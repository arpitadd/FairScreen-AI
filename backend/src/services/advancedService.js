/**
 * Advanced FairScreen AI features (100% free, deterministic, zero paid APIs):
 * - Career Time Machine (3 career paths + readiness % + missing skills)
 * - Team Builder (greedy set-cover for best 3-4 candidates covering all project skills)
 * - Second Opinion Panel (3 AI judges: HR, Tech Lead, Hiring Manager + disagreement spread)
 * - Rejected Gem Finder (low keyword rank but strong projects / GitHub proof)
 * - Fairness Dashboard (synthetic test dataset comparing Biased ATS vs FairScreen AI)
 */

const CAREER_TRACKS = [
  {
    id: "fullstack",
    title: "Full Stack Engineer",
    timeline: "6–12 months to role-ready",
    coreSkills: ["react", "node.js", "express", "mongodb", "rest api", "jwt", "git", "tailwind css", "docker"],
    milestone: "Build & deploy a full-stack SaaS app with auth, CI/CD, and cloud hosting.",
  },
  {
    id: "backend",
    title: "Backend & API Architect",
    timeline: "6–12 months to role-ready",
    coreSkills: ["node.js", "express", "python", "fastapi", "postgresql", "mongodb", "redis", "docker", "microservices", "rest api"],
    milestone: "Design a containerized microservice with caching, rate limiting, and automated tests.",
  },
  {
    id: "aiml",
    title: "AI / NLP Engineer",
    timeline: "6–15 months to role-ready",
    coreSkills: ["python", "machine learning", "nlp", "scikit-learn", "spacy", "sentence-transformers", "pandas", "numpy", "pytorch", "fastapi"],
    milestone: "Train, evaluate (NDCG/F1), and serve an NLP model via FastAPI.",
  },
  {
    id: "frontend",
    title: "Frontend & UI Engineer",
    timeline: "4–9 months to role-ready",
    coreSkills: ["react", "next.js", "typescript", "javascript", "tailwind css", "html", "css", "responsive design", "figma", "redux"],
    milestone: "Ship an accessible, mobile-first Next.js app with strong Core Web Vitals.",
  },
  {
    id: "devops",
    title: "Cloud & DevOps Engineer",
    timeline: "9–15 months to role-ready",
    coreSkills: ["linux", "git", "docker", "kubernetes", "aws", "ci/cd", "github actions", "nginx", "terraform", "bash"],
    milestone: "Automate build, test, and zero-downtime deployment pipelines on cloud.",
  },
  {
    id: "data",
    title: "Data Analyst / BI Engineer",
    timeline: "4–10 months to role-ready",
    coreSkills: ["python", "sql", "pandas", "numpy", "data analysis", "data visualization", "power bi", "tableau", "mysql"],
    milestone: "Publish an interactive analytics dashboard backed by cleaned SQL datasets.",
  },
];

/**
 * Career Time Machine: pick top 3 career paths from a candidate's resume.
 */
const predictCareerPaths = (resume) => {
  const skills = new Set((resume.parsedData?.skills || []).map((s) => s.toLowerCase().trim()));
  const ranked = CAREER_TRACKS.map((track) => {
    const matchedSkills = track.coreSkills.filter((s) => skills.has(s));
    const missingSkills = track.coreSkills.filter((s) => !skills.has(s));
    const readiness = Math.round((matchedSkills.length / track.coreSkills.length) * 100);
    return {
      id: track.id,
      title: track.title,
      timeline: track.timeline,
      readiness,
      matchedSkills,
      missingSkills,
      milestone: track.milestone,
    };
  }).sort((a, b) => b.readiness - a.readiness);

  return {
    resumeName: resume.originalFileName,
    totalSkills: skills.size,
    paths: ranked.slice(0, 3),
  };
};

/**
 * Team Builder: greedy set-cover selecting the best N (3 or 4) candidates
 * whose combined skills maximize coverage of required + nice-to-have job skills.
 */
const buildOptimalTeam = (applications, job, teamSize = 3) => {
  const targetSize = Math.min(Math.max(Number(teamSize) || 3, 2), 5);
  const allTargetSkills = [
    ...new Set(
      [...(job.requiredSkills || []), ...(job.niceToHaveSkills || [])]
        .map((s) => String(s).toLowerCase().trim())
        .filter(Boolean)
    ),
  ];

  const pool = applications.map((app) => ({
    app,
    skills: new Set((app.resumeId?.parsedData?.skills || []).map((s) => s.toLowerCase().trim())),
  }));

  const covered = new Set();
  const team = [];
  const chosenIds = new Set();

  while (team.length < targetSize && team.length < pool.length) {
    let best = null;
    let bestNewSkills = [];

    for (const item of pool) {
      if (chosenIds.has(item.app._id.toString())) continue;
      const newSkills = allTargetSkills.filter((s) => item.skills.has(s) && !covered.has(s));
      const candidateScore = newSkills.length * 1000 + (item.app.score?.total ?? 0);
      const bestScore = best
        ? bestNewSkills.length * 1000 + (best.app.score?.total ?? 0)
        : -1;
      if (candidateScore > bestScore) {
        best = item;
        bestNewSkills = newSkills;
      }
    }

    if (!best) break;
    chosenIds.add(best.app._id.toString());
    new Set(bestNewSkills).forEach((s) => covered.add(s));
    team.push({
      applicationId: best.app._id,
      candidateName: best.app.candidateId?.name || "Candidate",
      score: best.app.score?.total ?? 0,
      uniqueSkillsAdded: bestNewSkills,
      totalMatchedSkills: allTargetSkills.filter((s) => best.skills.has(s)),
    });
  }

  const uncoveredSkills = allTargetSkills.filter((s) => !covered.has(s));
  const coveragePct = allTargetSkills.length
    ? Math.round((covered.size / allTargetSkills.length) * 100)
    : 100;

  return {
    teamSize: team.length,
    coveragePct,
    coveredSkills: [...covered],
    uncoveredSkills,
    team,
  };
};

/**
 * Second Opinion Panel: 3 independent AI judges (HR, Tech Lead, Hiring Manager)
 * with explicit disagreement detection.
 */
const runSecondOpinionPanel = (application) => {
  const resume = application.resumeId || {};
  const text = String(resume.anonymizedText || "");
  const skills = resume.parsedData?.skills || [];
  const projects = resume.parsedData?.projects || [];
  const education = resume.parsedData?.education || [];
  const certs = resume.certificates || [];
  const verifiedCerts = certs.filter((c) => c.status === "verified").length;
  const ghVerified = resume.githubReport?.verifiedSkills?.length || 0;
  const integrityScore = resume.integrityReport?.score ?? 100;
  const wordCount = text.split(/\s+/).filter(Boolean).length;
  const hasMetrics = /\d+\s*(%|ms|x|\+|users|requests|days|hours)/.test(text.toLowerCase());

  // 1. HR Judge (integrity, education, clarity, verified credentials)
  let hr = 50;
  if (education.length > 0) hr += 15;
  if (wordCount >= 100) hr += 10;
  if (verifiedCerts > 0) hr += 10;
  hr += Math.round((integrityScore - 70) * 0.4);
  hr = Math.max(0, Math.min(100, hr));

  // 2. Tech Lead Judge (hard skills, projects, GitHub code proof)
  let tech = Math.round((application.score?.skillScore ?? 0) * 0.65);
  tech += Math.min(20, projects.length * 10);
  tech += Math.min(15, ghVerified * 4);
  tech = Math.max(0, Math.min(100, tech));

  // 3. Hiring Manager Judge (semantic fit, experience, quantified impact)
  let manager = Math.round(
    (application.score?.semanticScore ?? 0) * 0.55 +
      (application.score?.experienceScore ?? 0) * 0.35
  );
  if (hasMetrics) manager += 12;
  manager = Math.max(0, Math.min(100, manager));

  const judges = [
    {
      role: "HR Judge",
      score: hr,
      verdict: hr >= 75 ? "Strong Fit" : hr >= 55 ? "Borderline" : "Concerns",
      focus: "Integrity, education, resume clarity & verified certificates",
      comment:
        verifiedCerts > 0
          ? `Has ${verifiedCerts} verified certificate(s) and integrity score ${integrityScore}/100.`
          : `Integrity ${integrityScore}/100; ${education.length > 0 ? "education verified" : "missing clear education section"}.`,
    },
    {
      role: "Tech Lead Judge",
      score: tech,
      verdict: tech >= 75 ? "Strong Fit" : tech >= 55 ? "Borderline" : "Concerns",
      focus: "Required skill overlap, project depth & GitHub code proof",
      comment: `Found ${projects.length} project(s), ${skills.length} skills, and ${ghVerified} GitHub-verified skill(s).`,
    },
    {
      role: "Hiring Manager Judge",
      score: manager,
      verdict: manager >= 75 ? "Strong Fit" : manager >= 55 ? "Borderline" : "Concerns",
      focus: "Role relevance (semantic fit), experience & measurable impact",
      comment: hasMetrics
        ? "Shows quantified impact/metrics with strong role alignment."
        : "Good alignment potential, but resume lacks measurable impact numbers.",
    },
  ];

  const scores = judges.map((j) => j.score);
  const spread = Math.max(...scores) - Math.min(...scores);
  const highest = [...judges].sort((a, b) => b.score - a.score)[0];
  const lowest = [...judges].sort((a, b) => a.score - b.score)[0];

  return {
    averageScore: Math.round((scores.reduce((a, b) => a + b, 0) / 3) * 10) / 10,
    spread,
    disagreementLevel: spread >= 25 ? "High Disagreement" : spread >= 12 ? "Moderate Split" : "Consensus",
    summary:
      spread >= 15
        ? `${highest.role} (${highest.score}) and ${lowest.role} (${lowest.score}) disagree by ${spread} pts — great candidate for human review!`
        : `All three judges broadly agree (spread: only ${spread} pts).`,
    judges,
  };
};

/**
 * Rejected Gem Finder: surfaces lower-ranked candidates who have strong projects
 * or GitHub evidence despite weak keyword overlap.
 */
const findHiddenGems = (applications) => {
  const gems = [];
  for (const app of applications) {
    const total = app.score?.total ?? 0;
    const skillScore = app.score?.skillScore ?? 0;
    const projects = app.resumeId?.parsedData?.projects || [];
    const ghVerified = app.resumeId?.githubReport?.verifiedSkills?.length || 0;
    const integrity = app.resumeId?.integrityReport?.score ?? 100;

    // Candidate is low-ranked / weak keyword match BUT has genuine project or GitHub strength
    const isLowKeywordRank = total < 70 || skillScore < 60;
    const hasStrongEvidence = projects.length >= 1 || ghVerified >= 2;
    if (isLowKeywordRank && hasStrongEvidence && integrity >= 70) {
      const reasons = [];
      if (projects.length >= 1) reasons.push(`${projects.length} real project(s)`);
      if (ghVerified >= 1) reasons.push(`${ghVerified} GitHub-verified skill(s)`);
      if (integrity >= 85) reasons.push(`clean integrity (${integrity}/100)`);
      gems.push({
        applicationId: app._id,
        candidateName: app.candidateId?.name || "Candidate",
        score: total,
        skillScore,
        projectCount: projects.length,
        githubVerifiedCount: ghVerified,
        reason: `Low keyword score (${skillScore.toFixed(1)}%), but shows ${reasons.join(", ")}.`,
      });
    }
  }
  return {
    totalGems: gems.length,
    gems: gems.sort((a, b) => b.projectCount - a.projectCount || b.githubVerifiedCount - a.githubVerifiedCount),
  };
};

/**
 * Fairness Dashboard using clearly labelled SYNTHETIC (made-up) test data.
 * Demonstrates how shortlisting rates compare between a naive biased ATS
 * and FairScreen AI's anonymized screening pipeline.
 */
const getSyntheticFairnessDashboard = () => ({
  isSyntheticData: true,
  disclaimer:
    "Synthetic (made-up) benchmark dataset of 120 simulated applicants created purely to demonstrate fairness auditing — NOT real candidate demographics.",
  overallDisparity: {
    legacyAtsGapPct: 31,
    fairScreenGapPct: 3,
  },
  groups: [
    {
      category: "College Tier",
      rows: [
        { label: "Tier-1 (e.g. IIT/NIT)", legacyRate: 68, fairScreenRate: 44 },
        { label: "Tier-2 State Colleges", legacyRate: 42, fairScreenRate: 42 },
        { label: "Tier-3 Private / Open", legacyRate: 37, fairScreenRate: 41 },
      ],
    },
    {
      category: "Gender (Simulated)",
      rows: [
        { label: "Male", legacyRate: 56, fairScreenRate: 43 },
        { label: "Female", legacyRate: 38, fairScreenRate: 42 },
        { label: "Non-Binary / Undisclosed", legacyRate: 34, fairScreenRate: 41 },
      ],
    },
    {
      category: "Age Group (Simulated)",
      rows: [
        { label: "20–25 yrs", legacyRate: 58, fairScreenRate: 42 },
        { label: "26–35 yrs", legacyRate: 49, fairScreenRate: 43 },
        { label: "36+ yrs", legacyRate: 27, fairScreenRate: 40 },
      ],
    },
  ],
});

module.exports = {
  predictCareerPaths,
  buildOptimalTeam,
  runSecondOpinionPanel,
  findHiddenGems,
  getSyntheticFairnessDashboard,
};

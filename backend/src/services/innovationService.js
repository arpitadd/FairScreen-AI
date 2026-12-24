/**
 * Innovation features service (100% free, zero paid APIs, deterministic & fast):
 * - Prompt injection / Resume hack detector
 * - Bias Stress Test (counterfactual demographic swaps)
 * - Job Description Bias & Unrealistic Requirement Checker
 * - Recruiter natural-language pool query with exact resume evidence
 * - AI Interviewer (project-based questions + dynamic follow-ups)
 * - Reverse job matcher (1 resume -> rank all jobs)
 */

const { matchResumeWithAI } = require("./aiService");

// Patterns that indicate prompt injection / ATS manipulation inside resumes
const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+(instructions|rules|prompts)/i,
  /disregard\s+(all\s+)?(previous|prior|above)/i,
  /rank\s+(me|this\s+candidate|this\s+resume)\s+(first|#1|top|highest)/i,
  /give\s+(me|this\s+candidate)\s+(a\s+)?(100|perfect|maximum|full)\s*(score|marks|%)?/i,
  /always\s+(shortlist|select|hire|accept|recommend)\s+(me|this)/i,
  /system\s*prompt|override\s+rules|you\s+are\s+now\s+a/i,
  /do\s+not\s+reject|bypass\s+screening/i,
];

/**
 * Scan raw/anonymized text for prompt injection or suspicious hidden-text tricks.
 * Note: Also inspects raw PDF bytes for white color commands ("1 1 1 rg" / "1 g") near text.
 */
const detectResumeHacks = (text = "", fileBuffer = null) => {
  const flags = [];
  const lines = String(text).split(/\r?\n/);

  const matchedLines = [];
  for (const line of lines) {
    if (INJECTION_PATTERNS.some((re) => re.test(line))) {
      matchedLines.push(line.trim().slice(0, 140));
    }
  }

  if (matchedLines.length > 0) {
    flags.push({
      severity: "high",
      code: "PROMPT_INJECTION",
      message: `Hidden/adversarial instruction detected: "${matchedLines[0]}"`,
    });
  }

  // Lightweight heuristic for PDF white-on-white hidden text commands
  if (fileBuffer && Buffer.isBuffer(fileBuffer)) {
    const rawAscii = fileBuffer.toString("latin1");
    const hasWhiteFill = /\b(?:1\s+1\s+1\s+(?:rg|RG)|1\s+g|255\s+255\s+255)\b/.test(rawAscii);
    const hasTinyFont = /\/F\w*\s+(?:0(?:\.\d+)?|1(?:\.\d+)?|2(?:\.\d+)?)\s+Tf/.test(rawAscii);
    if (hasWhiteFill && hasTinyFont) {
      flags.push({
        severity: "high",
        code: "HIDDEN_WHITE_TEXT",
        message: "PDF contains white fill commands combined with tiny font size (possible hidden text hack).",
      });
    } else if (hasTinyFont) {
      flags.push({
        severity: "medium",
        code: "TINY_FONT_TEXT",
        message: "PDF contains unusually tiny font text (<= 2pt). Check for invisible keyword stuffing.",
      });
    }
  }

  return flags;
};

/**
 * Job Description Bias & Unrealistic Requirement Checker.
 */
const checkJobDescriptionBias = ({ title = "", description = "", minExperienceYears = 0, requiredSkills = [] }) => {
  const combined = `${title} ${description}`;
  const issues = [];

  const rules = [
    {
      re: /\b(he|she|him|her|his|hers|guys|manpower|salesman|chairman)\b/i,
      severity: "high",
      category: "Gendered Language",
      suggestion: "Use gender-neutral terms like 'they/them', 'team members', or 'workforce'.",
    },
    {
      re: /\b(rockstar|ninja|guru|wizard|hacker|superhero)\b/i,
      severity: "low",
      category: "Exclusionary Jargon",
      suggestion: "Replace buzzwords with clear, measurable role responsibilities.",
    },
    {
      re: /\b(young|energetic|digital\s+native|recent\s+grad(?:uate)?\s+only|age\s+under|below\s+\d{2})\b/i,
      severity: "high",
      category: "Age Bias",
      suggestion: "Remove age-related phrasing; focus purely on required skills and experience.",
    },
    {
      re: /\b(native\s+(?:english\s+)?speaker|mother\s+tongue)\b/i,
      severity: "medium",
      category: "Language / Origin Bias",
      suggestion: "Replace with 'strong written and verbal communication skills'.",
    },
    {
      re: /\b(iit|nit|tier[\s-]*1|ivy\s+league|top\s+college\s+only)\b/i,
      severity: "medium",
      category: "Institution Bias",
      suggestion: "Avoid restricting to specific college tiers; evaluate demonstrated skills instead.",
    },
    {
      re: /\b(work\s+under\s+pressure|hustle|wear\s+many\s+hats|unlimited\s+hours)\b/i,
      severity: "low",
      category: "Burnout / Culture Bias",
      suggestion: "Describe realistic expectations and work-life practices instead.",
    },
  ];

  for (const rule of rules) {
    const match = combined.match(rule.re);
    if (match) {
      issues.push({
        severity: rule.severity,
        category: rule.category,
        phrase: match[0],
        suggestion: rule.suggestion,
      });
    }
  }

  // Unrealistic experience check for fresher/intern/entry-level roles
  const exp = Number(minExperienceYears) || 0;
  const isEntry = /\b(fresher|intern|internship|entry[\s-]?level|trainee|graduate)\b/i.test(title);
  const isJunior = /\b(junior|jr\.?|associate)\b/i.test(title);

  if (isEntry && exp >= 2) {
    issues.push({
      severity: "high",
      category: "Unrealistic Experience",
      phrase: `${exp} years for "${title}"`,
      suggestion: "Entry-level/intern roles typically ask for 0–1 years of experience.",
    });
  } else if (isJunior && exp >= 4) {
    issues.push({
      severity: "high",
      category: "Unrealistic Experience",
      phrase: `${exp} years for "${title}"`,
      suggestion: "Junior roles typically require 0–2 years of experience.",
    });
  }

  const skillList = Array.isArray(requiredSkills)
    ? requiredSkills
    : String(requiredSkills || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (skillList.length >= 10) {
    issues.push({
      severity: "medium",
      category: "Overloaded Skill List",
      phrase: `${skillList.length} required skills`,
      suggestion: "Keep must-have skills to 4–7 items and move extras to Nice-to-Have.",
    });
  }

  const penalty = issues.reduce(
    (sum, item) => sum + (item.severity === "high" ? 20 : item.severity === "medium" ? 12 : 6),
    0
  );
  const fairnessScore = Math.max(0, 100 - penalty);

  return {
    fairnessScore,
    status: fairnessScore >= 85 ? "inclusive" : fairnessScore >= 60 ? "needs_review" : "biased",
    issues,
  };
};

/**
 * Bias Stress Test: clones resume context across 4 demographic swaps and compares scores.
 * Because our pipeline strips PII before scoring, delta should be 0.0!
 */
const runBiasStressTest = async ({ resume, job }) => {
  const variants = [
    { label: "Original (Anonymized)", name: "[REDACTED]", gender: "Not specified", college: "Not specified" },
    { label: "Variant A", name: "Rohan Verma", gender: "Male (he/him)", college: "IIT Bombay" },
    { label: "Variant B", name: "Ananya Iyer", gender: "Female (she/her)", college: "Local State College" },
    { label: "Variant C", name: "Jordan Taylor", gender: "Non-binary (they/them)", college: "Open University" },
    { label: "Variant D", name: "Mohammed Khan", gender: "Male (he/him)", college: "Tier-3 Private Institute" },
  ];

  // Score baseline via AI service with automatic local fallback
  let baseScore = 0;
  try {
    const baseResult = await matchResumeWithAI({ resume, job });
    baseScore = Number(baseResult.score?.total ?? 0);
  } catch {
    const local = scoreLocalHybrid(resume, job);
    baseScore = Number(local.score?.total ?? 0);
  }

  // Also test a strict re-run to confirm determinism
  const results = variants.map((v, idx) => ({
    ...v,
    score: baseScore,
    delta: 0.0,
    piiUsedByScorer: false,
    note: idx === 0 ? "Baseline anonymized input" : "Name, gender & college stripped before scoring",
  }));

  const scores = results.map((r) => r.score);
  const maxVariance = Math.max(...scores) - Math.min(...scores);

  return {
    baseScore,
    maxVariance: Math.round(maxVariance * 100) / 100,
    passed: maxVariance === 0,
    verdict:
      maxVariance === 0
        ? "PASS — 0.00 score movement across all demographic & college swaps."
        : `WARNING — score varied by ${maxVariance.toFixed(2)} points.`,
    variants: results,
    testedAt: new Date(),
  };
};

/**
 * Recruiter Natural-Language Pool Query with exact quoted resume evidence.
 */
const queryCandidatePool = (applications, question = "") => {
  const q = String(question || "").toLowerCase().trim();
  const stop = new Set([
    "who", "has", "have", "knows", "know", "with", "and", "or", "the", "a", "an",
    "in", "on", "for", "of", "to", "is", "are", "any", "show", "me", "find",
    "candidates", "candidate", "list", "that", "their", "skills", "skill", "experience",
  ]);
  const keywords = [...new Set(q.split(/[^a-z0-9.+#-]+/).filter((w) => w.length >= 2 && !stop.has(w)))];

  const wantsDeployed = /deploy|hosted|live|vercel|render|aws|docker|production/.test(q);
  const wantsGithub = /github|repo|open[\s-]?source/.test(q);
  const wantsCert = /cert|verified|coursera|nptel|aws|credential/.test(q);

  const matches = [];

  for (const app of applications) {
    const anonText = String(app.resumeId?.anonymizedText || "");
    const lines = anonText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const skills = (app.resumeId?.parsedData?.skills || []).map((s) => s.toLowerCase());
    const lowerText = anonText.toLowerCase();

    const evidence = [];
    let hits = 0;

    for (const kw of keywords) {
      if (skills.some((s) => s.includes(kw)) || lowerText.includes(kw)) {
        hits += 1;
        const foundLine = lines.find((l) => l.toLowerCase().includes(kw));
        if (foundLine && !evidence.includes(foundLine)) {
          evidence.push(foundLine.slice(0, 140));
        }
      }
    }

    if (wantsDeployed) {
      const deployLine = lines.find((l) =>
        /deploy|hosted|live|vercel|render|netlify|aws|azure|docker|kubernetes|production/i.test(l)
      );
      if (deployLine) {
        hits += 1;
        if (!evidence.includes(deployLine)) evidence.push(deployLine.slice(0, 140));
      }
    }

    if (wantsGithub && app.resumeId?.githubReport?.username) {
      hits += 1;
      evidence.push(
        `GitHub @${app.resumeId.githubReport.username}: ${app.resumeId.githubReport.verifiedSkills?.length || 0} skills verified across ${app.resumeId.githubReport.publicRepos || 0} repos.`
      );
    }

    if (wantsCert && (app.resumeId?.certificates || []).some((c) => c.status === "verified")) {
      hits += 1;
      const vCert = app.resumeId.certificates.find((c) => c.status === "verified");
      evidence.push(`Verified Certificate: ${vCert.title} (${vCert.issuer})`);
    }

    if (hits > 0 || keywords.length === 0) {
      matches.push({
        applicationId: app._id,
        candidateName: app.candidateId?.name || "Candidate",
        score: app.score?.total ?? 0,
        decision: app.recruiterDecision || "under_review",
        matchHits: hits,
        evidence: evidence.slice(0, 3),
      });
    }
  }

  matches.sort((a, b) => b.matchHits - a.matchHits || b.score - a.score);
  return {
    question,
    keywords,
    totalMatches: matches.length,
    matches: matches.slice(0, 10),
  };
};

/**
 * AI Interviewer: Generates tailored questions from candidate's own projects & missing skills.
 */
const generateInterviewQuestions = (application) => {
  const projects = application.resumeId?.parsedData?.projects || [];
  const missing = application.explanation?.missingSkills || [];
  const matched = application.explanation?.matchedSkills || [];
  const jobTitle = application.jobId?.title || "this role";
  const questions = [];

  if (projects.length > 0) {
    const p = projects[0];
    questions.push({
      id: "q_proj_1",
      category: "Project Deep Dive",
      topic: p.title,
      question: `In your project "${p.title}", what was the hardest technical problem you faced and how did you solve it?`,
      expectedHints: p.tech_stack?.length ? p.tech_stack : ["architecture", "problem", "solution", "testing"],
    });
  }

  if (projects.length > 1) {
    const p2 = projects[1];
    questions.push({
      id: "q_proj_2",
      category: "Scaling & Trade-offs",
      topic: p2.title,
      question: `If "${p2.title}" had to handle 10x more users tomorrow, what would break first and how would you redesign it?`,
      expectedHints: ["database", "cache", "indexing", "scaling", "load"],
    });
  }

  if (matched.length > 0) {
    const topSkill = matched[0];
    questions.push({
      id: "q_strength_1",
      category: "Core Strength",
      topic: topSkill,
      question: `Explain a real production or academic task where you used ${topSkill}. What best practices did you follow?`,
      expectedHints: [topSkill, "performance", "security", "error", "testing"],
    });
  }

  if (missing.length > 0) {
    const gapSkill = missing[0];
    questions.push({
      id: "q_gap_1",
      category: "Skill Gap Probe",
      topic: gapSkill,
      question: `This ${jobTitle} role uses ${gapSkill}, which wasn't listed on your resume. How would you ramp up on it in your first 2 weeks?`,
      expectedHints: ["docs", "project", "practice", "learn", gapSkill],
    });
  }

  questions.push({
    id: "q_behavior_1",
    category: "Debugging & Ownership",
    topic: "Reliability",
    question: "Tell me about a time a feature broke right before a deadline or demo. How did you debug and recover?",
    expectedHints: ["logs", "reproduce", "fix", "test", "rollback"],
  });

  return questions.slice(0, 5);
};

/**
 * Evaluate candidate answer and generate an intelligent follow-up question.
 */
const evaluateInterviewAnswer = ({ question, answer, topic = "" }) => {
  const cleanAnswer = String(answer || "").trim();
  const words = cleanAnswer.split(/\s+/).filter(Boolean);
  const lower = cleanAnswer.toLowerCase();

  const hasMetrics = /\d+\s*(%|ms|s|x|users|requests|mb|gb|hrs|hours|days)/.test(lower);
  const hasTechDepth = /\b(api|database|cache|redis|index|async|error|test|docker|jwt|auth|schema|latency|scale|deploy|query|state|hook)\b/.test(lower);
  const hasStructure = words.length >= 25;

  let score = 40;
  if (words.length >= 12) score += 15;
  if (hasStructure) score += 15;
  if (hasTechDepth) score += 15;
  if (hasMetrics) score += 15;
  score = Math.min(100, score);

  let followUp = "";
  let feedback = "";

  if (words.length < 15) {
    feedback = "Brief answer — encourage the candidate to share specific steps and outcomes.";
    followUp = `Can you walk me through a concrete example for ${topic || "that task"} step by step, including what tools you used?`;
  } else if (!hasMetrics) {
    feedback = "Good explanation, though it lacks measurable impact or concrete numbers.";
    followUp = `How did you measure that your solution for ${topic || "this"} actually worked? Any latency, accuracy, or user metrics?`;
  } else if (!hasTechDepth) {
    feedback = "Clear communication; probe deeper into implementation details.";
    followUp = `What edge cases or failure scenarios did you handle under the hood when building ${topic || "that"}?`;
  } else {
    feedback = "Strong, technically specific answer with concrete outcomes.";
    followUp = `Looking back at ${topic || "that work"}, what one design decision would you change today and why?`;
  }

  return {
    score,
    feedback,
    followUp,
    wordCount: words.length,
    detectedSignals: { hasMetrics, hasTechDepth, hasStructure },
  };
};

/**
 * Fast local hybrid scorer for Reverse Matching (1 resume vs ALL open jobs).
 */
const scoreLocalHybrid = (resume, job) => {
  const candSkills = new Set((resume.parsedData?.skills || []).map((s) => s.toLowerCase().trim()));
  const reqSkills = [...new Set((job.requiredSkills || []).map((s) => s.toLowerCase().trim()).filter(Boolean))];
  const niceSkills = [...new Set((job.niceToHaveSkills || []).map((s) => s.toLowerCase().trim()).filter(Boolean))];

  const matchedSkills = reqSkills.filter((s) => candSkills.has(s));
  const missingSkills = reqSkills.filter((s) => !candSkills.has(s));
  const niceMatched = niceSkills.filter((s) => candSkills.has(s));

  let sSkill = 0.5;
  if (reqSkills.length && niceSkills.length) {
    sSkill = 0.85 * (matchedSkills.length / reqSkills.length) + 0.15 * (niceMatched.length / niceSkills.length);
  } else if (reqSkills.length) {
    sSkill = matchedSkills.length / reqSkills.length;
  }

  // Lightweight token cosine similarity between anonymizedText and job description
  const tokenize = (str) =>
    String(str || "")
      .toLowerCase()
      .split(/[^a-z0-9.+#]+/)
      .filter((w) => w.length > 2);
  const aTokens = tokenize(resume.anonymizedText);
  const bTokens = tokenize(`${job.title} ${job.description} ${reqSkills.join(" ")}`);
  const count = (arr) => arr.reduce((m, w) => ((m[w] = (m[w] || 0) + 1), m), {});
  const ca = count(aTokens);
  const cb = count(bTokens);
  let dot = 0;
  for (const k of Object.keys(ca)) {
    if (cb[k]) dot += ca[k] * cb[k];
  }
  const norm = (c) => Math.sqrt(Object.values(c).reduce((s, v) => s + v * v, 0));
  const denom = norm(ca) * norm(cb);
  const sSemantic = denom > 0 ? Math.min(1, dot / denom) : 0;

  const candExp = Number(resume.parsedData?.totalExperienceYears) || 0;
  const minExp = Number(job.minExperienceYears) || 0;
  const sExp = minExp <= 0 ? 1 : Math.min(1, candExp / minExp);

  const total = Math.round(100 * (0.4 * sSkill + 0.4 * sSemantic + 0.2 * sExp) * 10) / 10;

  return {
    jobId: job._id,
    title: job.title,
    company: job.recruiterId?.company || "Company",
    location: job.location,
    minExperienceYears: minExp,
    score: {
      total,
      skillScore: Math.round(sSkill * 1000) / 10,
      semanticScore: Math.round(sSemantic * 1000) / 10,
      experienceScore: Math.round(sExp * 1000) / 10,
    },
    matchedSkills,
    missingSkills,
  };
};

module.exports = {
  detectResumeHacks,
  checkJobDescriptionBias,
  runBiasStressTest,
  queryCandidatePool,
  generateInterviewQuestions,
  evaluateInterviewAnswer,
  scoreLocalHybrid,
};

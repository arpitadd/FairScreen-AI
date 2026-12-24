/**
 * Final polish Responsible-AI features (100% free, zero paid APIs):
 * - Confidence Meter (flags low-confidence / badly parsed resumes for manual review)
 * - Project Deep-Dive Quiz ("only the real builder could answer this")
 * - Ask Why Not Me (strictly self-only, evidence-based explanation)
 */

const { anonymizeFallbackText } = (() => {
  // Simple PII stripper for OCR-extracted text when saved without FastAPI
  const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
  const PHONE_RE = /(?<!\d)(?:\+\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4,5}(?!\d)/g;
  return {
    anonymizeFallbackText: (text) => {
      const removed = [];
      let out = String(text || "");
      if (EMAIL_RE.test(out)) {
        out = out.replace(EMAIL_RE, "[EMAIL_REDACTED]");
        removed.push("email");
      }
      if (PHONE_RE.test(out)) {
        out = out.replace(PHONE_RE, "[PHONE_REDACTED]");
        removed.push("phone");
      }
      return { anonymizedText: out.trim(), removedPiiFields: removed };
    },
  };
})();

const KNOWN_SKILLS = [
  "python", "java", "javascript", "typescript", "c++", "c#", "sql", "react",
  "next.js", "tailwind css", "html", "css", "node.js", "express", "fastapi",
  "flask", "django", "spring boot", "mongodb", "mysql", "postgresql", "redis",
  "docker", "kubernetes", "git", "github", "aws", "rest api", "jwt", "nlp",
  "spacy", "machine learning", "deep learning", "scikit-learn", "pandas", "numpy",
  "data structures", "algorithms", "oop", "dbms", "figma", "linux", "ci/cd",
];

const extractSkillsFromText = (text = "") => {
  const lower = String(text).toLowerCase();
  return KNOWN_SKILLS.filter((sk) => {
    const escaped = sk.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, "i").test(lower);
  });
};

/**
 * Confidence Meter: scores how trustworthy the AI's parsing & match score are.
 */
const computeConfidenceMeter = (resume) => {
  if (!resume) {
    return { score: 0, level: "low", needsManualReview: true, reasons: ["Resume record missing."] };
  }

  let conf = 100;
  const reasons = [];
  const text = String(resume.anonymizedText || "");
  const wordCount = text.split(/\s+/).filter(Boolean).length;
  const skills = resume.parsedData?.skills || [];
  const education = resume.parsedData?.education || [];
  const experience = resume.parsedData?.experience || [];
  const projects = resume.parsedData?.projects || [];
  const warnings = resume.warnings || [];

  if (wordCount < 40) {
    conf -= 45;
    reasons.push(`Very little text extracted (${wordCount} words) — possible scanned/image PDF.`);
  } else if (wordCount < 90) {
    conf -= 20;
    reasons.push(`Short resume content (${wordCount} words).`);
  }

  if (skills.length === 0) {
    conf -= 25;
    reasons.push("Zero recognizable skills extracted.");
  }
  if (education.length === 0) {
    conf -= 10;
    reasons.push("No education section detected.");
  }
  if (experience.length === 0 && projects.length === 0) {
    conf -= 15;
    reasons.push("Neither experience nor projects section detected.");
  }
  if (warnings.length > 0) {
    conf -= Math.min(15, warnings.length * 5);
    reasons.push(`Parser produced ${warnings.length} warning(s).`);
  }
  if (resume.fileType === "ocr") {
    conf -= 10;
    reasons.push("Extracted via OCR — verify spelling/dates manually.");
  }

  conf = Math.max(5, Math.min(100, conf));
  const level = conf >= 78 ? "high" : conf >= 52 ? "medium" : "low";

  return {
    score: conf,
    level,
    needsManualReview: level === "low",
    reasons: reasons.length > 0 ? reasons : ["All key sections parsed cleanly with rich content."],
  };
};

/**
 * Project Deep-Dive Quiz: generates "only the real builder knows this" questions
 * from each listed project.
 */
const generateProjectDeepDiveQuiz = (resume) => {
  const projects = resume?.parsedData?.projects || [];
  if (projects.length === 0) {
    return {
      totalProjects: 0,
      quiz: [
        {
          projectTitle: "General Technical Build",
          techStack: resume?.parsedData?.skills?.slice(0, 4) || [],
          questions: [
            "Walk through one project you built from scratch: what folders/modules did you create first and why?",
            "What was the trickiest bug you personally fixed, and how did you trace the root cause?",
            "If the database or external API went down, how would your code handle it gracefully?",
          ],
        },
      ],
    };
  }

  const quiz = projects.slice(0, 4).map((p) => {
    const stack = p.tech_stack || [];
    const stackLabel = stack.length > 0 ? stack.slice(0, 3).join(", ") : "your chosen stack";
    const mainTech = stack[0] || "the backend";
    return {
      projectTitle: p.title || "Listed Project",
      techStack: stack,
      questions: [
        `In "${p.title}", trace a single user request end-to-end across ${stackLabel} (exact files, routes, or functions involved).`,
        `Why did you pick ${mainTech} over an alternative for "${p.title}"? What trade-off did you run into?`,
        `Describe one real bug or failure that broke "${p.title}" while building it, and the exact fix you wrote.`,
        `If another developer cloned "${p.title}" right now, what environment variable, edge case, or hidden setup step could trip them up?`,
      ],
    };
  });

  return {
    totalProjects: projects.length,
    quiz,
  };
};

/**
 * "Ask Why Not Me?" — strictly self-only, evidence-based explanation.
 * NEVER exposes or references any other applicant's data.
 */
const buildWhyNotMeExplanation = (application) => {
  const matched = application.explanation?.matchedSkills || [];
  const missing = application.explanation?.missingSkills || [];
  const score = application.score || {};
  const job = application.jobId || {};
  const resume = application.resumeId || {};
  const candYears = resume.parsedData?.totalExperienceYears ?? 0;
  const reqYears = job.minExperienceYears ?? 0;
  const confidence = computeConfidenceMeter(resume);

  const reasons = [];
  if (missing.length > 0) {
    reasons.push(
      `Missing ${missing.length} required skill(s): ${missing.join(", ")}.`
    );
  }
  if (reqYears > 0 && candYears < reqYears) {
    reasons.push(
      `Experience gap: resume showed ${candYears} yr(s) vs ${reqYears} yr(s) requested for "${job.title}".`
    );
  }
  if ((score.semanticScore ?? 0) < 60) {
    reasons.push(
      `Semantic description alignment was ${Number(score.semanticScore || 0).toFixed(1)}/100 — project wording may not clearly reflect the role responsibilities.`
    );
  }
  if (confidence.needsManualReview) {
    reasons.push(
      `Low parsing confidence (${confidence.score}%) — some sections may have been missed by the parser. Consider uploading a cleaner text-based PDF or using the Resume Builder.`
    );
  }
  if (application.recruiterNotes) {
    reasons.push(`Recruiter feedback note: "${application.recruiterNotes}"`);
  }
  if (reasons.length === 0) {
    reasons.push(
      "Your qualifications matched the role well. Final decisions are made by human recruiters based on team needs and role fit."
    );
  }

  return {
    privacyGuarantee: "This explanation uses ONLY your own resume and this job posting. No other applicant's data is ever included.",
    status: application.recruiterDecision || "under_review",
    jobTitle: job.title || "Role",
    yourScore: score.total ?? 0,
    strengths: matched,
    gaps: missing,
    evidenceBasedReasons: reasons,
    nextSteps: application.suggestions || [],
    confidence,
  };
};

module.exports = {
  anonymizeFallbackText,
  extractSkillsFromText,
  computeConfidenceMeter,
  generateProjectDeepDiveQuiz,
  buildWhyNotMeExplanation,
};

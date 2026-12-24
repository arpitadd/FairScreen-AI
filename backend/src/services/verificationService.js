const axios = require("axios");

// Trusted certificate issuer domains (lowercase suffixes)
const TRUSTED_CERT_DOMAINS = [
  "coursera.org",
  "credly.com",
  "youracclaim.com",
  "edx.org",
  "udemy.com",
  "ude.my",
  "hackerrank.com",
  "leetcode.com",
  "kaggle.com",
  "freecodecamp.org",
  "nptel.ac.in",
  "swayam.gov.in",
  "onlinecourses.nptel.ac.in",
  "infyspringboard.onwingspan.com",
  "learn.microsoft.com",
  "credential.net",
  "badgr.com",
  "aws.amazon.com",
  "cp.certmetrics.com",
  "cloud.google.com",
  "google.accredible.com",
  "certificates.cs50.io",
  "linkedin.com",
  "oracle.com",
  "ibm.com",
  "cisco.com",
  "meta.com",
  "mongodb.com",
  "learn.mongodb.com",
  "postman.com",
  "github.com",
];

// Map GitHub repo languages/topics to common resume skill names
const LANGUAGE_SKILL_MAP = {
  javascript: ["javascript", "node.js", "express", "react", "next.js"],
  typescript: ["typescript", "javascript", "react", "next.js"],
  python: ["python", "fastapi", "flask", "django", "nlp", "machine learning"],
  java: ["java", "spring boot"],
  "c++": ["c++", "data structures", "algorithms"],
  c: ["c"],
  "c#": ["c#"],
  html: ["html", "css", "responsive design"],
  css: ["css", "tailwind css", "html"],
  scss: ["sass", "css"],
  go: ["go"],
  rust: ["rust"],
  php: ["php"],
  kotlin: ["kotlin"],
  swift: ["swift"],
  sql: ["sql", "mysql", "postgresql"],
  "jupyter notebook": ["python", "machine learning", "pandas", "numpy", "data analysis"],
  shell: ["bash", "linux"],
  dockerfile: ["docker"],
};

const isTrustedDomain = (hostname) => {
  const host = hostname.toLowerCase().replace(/^www\./, "");
  return TRUSTED_CERT_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`));
};

/**
 * Verify a candidate certificate by checking:
 * 1. URL syntax (HTTPS preferred)
 * 2. Trusted issuer domain match
 * 3. Live HTTP reachability (HEAD with GET fallback, short timeout)
 * 4. Presence of credential ID or verification URL
 */
const verifyCertificate = async ({ title, issuer, credentialId, verificationUrl, issueDate }) => {
  const cleanUrl = String(verificationUrl || "").trim();
  const cleanId = String(credentialId || "").trim();

  if (!cleanUrl) {
    return {
      title: String(title || "").trim(),
      issuer: String(issuer || "").trim(),
      credentialId: cleanId,
      verificationUrl: "",
      issueDate: String(issueDate || "").trim(),
      status: cleanId ? "needs_review" : "unverified",
      statusReason: cleanId
        ? "Credential ID provided, but no verification URL to auto-check. Recruiter can manually verify."
        : "No verification URL or credential ID provided.",
      trustedDomain: false,
      urlReachable: false,
      checkedAt: new Date(),
    };
  }

  let parsed;
  try {
    parsed = new URL(cleanUrl);
    if (!["http:", "https:"].includes(parsed.protocol)) {
      throw new Error("Invalid protocol");
    }
  } catch {
    return {
      title: String(title || "").trim(),
      issuer: String(issuer || "").trim(),
      credentialId: cleanId,
      verificationUrl: cleanUrl,
      issueDate: String(issueDate || "").trim(),
      status: "invalid_link",
      statusReason: "Verification URL is not a valid HTTP/HTTPS link.",
      trustedDomain: false,
      urlReachable: false,
      checkedAt: new Date(),
    };
  }

  const trusted = isTrustedDomain(parsed.hostname);
  let reachable = false;
  let httpStatus = null;

  try {
    const res = await axios.get(parsed.href, {
      timeout: 5500,
      maxRedirects: 5,
      validateStatus: (status) => status < 500,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; FairScreenAI-Verifier/1.0)",
      },
    });
    httpStatus = res.status;
    // Some trusted platforms return 403/401 to bots even for valid live pages
    reachable = res.status < 400 || (trusted && [401, 403].includes(res.status));
  } catch {
    reachable = false;
  }

  let status = "unverified";
  let statusReason = "";

  if (trusted && reachable) {
    status = "verified";
    statusReason = `Trusted issuer domain (${parsed.hostname}) and live link responded${httpStatus ? ` (HTTP ${httpStatus})` : ""}.`;
  } else if (trusted && !reachable) {
    status = "needs_review";
    statusReason = `Trusted issuer domain (${parsed.hostname}), but automated link check timed out or was blocked. Recruiter should click to verify.`;
  } else if (!trusted && reachable) {
    status = "needs_review";
    statusReason = `Link is reachable (HTTP ${httpStatus}), but domain (${parsed.hostname}) is not in the pre-approved issuer list.`;
  } else {
    status = "invalid_link";
    statusReason = `Could not reach ${parsed.hostname} and it is not a recognized certificate domain.`;
  }

  return {
    title: String(title || "").trim(),
    issuer: String(issuer || "").trim(),
    credentialId: cleanId,
    verificationUrl: parsed.href,
    issueDate: String(issueDate || "").trim(),
    status,
    statusReason,
    trustedDomain: trusted,
    urlReachable: reachable,
    checkedAt: new Date(),
  };
};

/**
 * Verify claimed resume skills against a candidate's public GitHub profile
 * using the free, unauthenticated GitHub REST API.
 */
const analyzeGithubProfile = async (rawUsername, claimedSkills = []) => {
  const username = String(rawUsername || "")
    .trim()
    .replace(/^https?:\/\/(www\.)?github\.com\//i, "")
    .replace(/^@/, "")
    .split("/")[0]
    .trim();

  if (!username) {
    throw new Error("Please enter a valid GitHub username.");
  }

  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "FairScreenAI-SkillVerifier",
  };

  const [profileRes, reposRes] = await Promise.all([
    axios.get(`https://api.github.com/users/${encodeURIComponent(username)}`, {
      headers,
      timeout: 7000,
    }),
    axios.get(
      `https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=30&sort=updated`,
      { headers, timeout: 7000 }
    ),
  ]);

  const profile = profileRes.data;
  const repos = Array.isArray(reposRes.data) ? reposRes.data : [];

  const langCounts = {};
  const evidenceTokens = new Set();
  let totalStars = 0;

  for (const repo of repos) {
    totalStars += Number(repo.stargazers_count) || 0;
    if (repo.language) {
      const lang = repo.language.toLowerCase();
      langCounts[lang] = (langCounts[lang] || 0) + 1;
      evidenceTokens.add(lang);
      (LANGUAGE_SKILL_MAP[lang] || []).forEach((s) => evidenceTokens.add(s));
    }
    if (Array.isArray(repo.topics)) {
      repo.topics.forEach((t) => evidenceTokens.add(String(t).toLowerCase()));
    }
    const textBlob = `${repo.name || ""} ${repo.description || ""}`.toLowerCase();
    for (const skill of claimedSkills) {
      const sk = String(skill).toLowerCase();
      if (sk.length >= 2 && textBlob.includes(sk)) {
        evidenceTokens.add(sk);
      }
    }
  }

  const topLanguages = Object.entries(langCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([lang]) => lang);

  const normalizedClaimed = [
    ...new Set(claimedSkills.map((s) => String(s).trim().toLowerCase()).filter(Boolean)),
  ];

  const verifiedSkills = normalizedClaimed.filter((sk) => evidenceTokens.has(sk));
  const unverifiedSkills = normalizedClaimed.filter((sk) => !evidenceTokens.has(sk));

  const sampleRepos = repos
    .sort((a, b) => (b.stargazers_count || 0) - (a.stargazers_count || 0))
    .slice(0, 5)
    .map((r) => ({
      name: r.name,
      language: r.language || "Mixed",
      stars: Number(r.stargazers_count) || 0,
      url: r.html_url,
      description: String(r.description || "").slice(0, 120),
    }));

  return {
    username: profile.login || username,
    profileUrl: profile.html_url || `https://github.com/${username}`,
    publicRepos: Number(profile.public_repos) || repos.length,
    totalStars,
    followers: Number(profile.followers) || 0,
    topLanguages,
    verifiedSkills,
    unverifiedSkills,
    sampleRepos,
    checkedAt: new Date(),
  };
};

/**
 * Lightweight Resume Integrity & Keyword-Stuffing Detector.
 * Runs locally on parsed/anonymized resume data (zero external APIs).
 */
const runIntegrityCheck = (resume, fileBuffer = null) => {
  const { detectResumeHacks } = require("./innovationService");
  const flags = [];
  let penalty = 0;

  // 0. Prompt injection & PDF hidden white-text hack detection
  const hackFlags = detectResumeHacks(resume.anonymizedText || "", fileBuffer);
  for (const hf of hackFlags) {
    flags.push(hf);
    penalty += hf.severity === "high" ? 30 : 12;
  }

  const text = String(resume.anonymizedText || "");
  const skills = Array.isArray(resume.parsedData?.skills) ? resume.parsedData.skills : [];
  const experience = Array.isArray(resume.parsedData?.experience) ? resume.parsedData.experience : [];
  const projects = Array.isArray(resume.parsedData?.projects) ? resume.parsedData.projects : [];
  const education = Array.isArray(resume.parsedData?.education) ? resume.parsedData.education : [];

  // 1. Keyword stuffing check (same skill repeated abnormally many times)
  const lowerText = text.toLowerCase();
  const stuffed = [];
  for (const sk of skills) {
    if (sk.length < 3) continue;
    const escaped = sk.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const matches = lowerText.match(new RegExp(`\\b${escaped}\\b`, "g")) || [];
    if (matches.length >= 8) {
      stuffed.push(`${sk} (${matches.length}x)`);
    }
  }
  if (stuffed.length > 0) {
    penalty += 20;
    flags.push({
      severity: "high",
      code: "KEYWORD_STUFFING",
      message: `Unusually high repetition detected: ${stuffed.slice(0, 4).join(", ")}.`,
    });
  }

  // 2. Too many skills with zero project or experience proof
  if (skills.length >= 10 && projects.length === 0 && experience.length === 0) {
    penalty += 25;
    flags.push({
      severity: "high",
      code: "UNBACKED_SKILLS",
      message: `Lists ${skills.length} skills but has no detected projects or experience demonstrating them.`,
    });
  } else if (skills.length >= 18) {
    penalty += 10;
    flags.push({
      severity: "low",
      code: "LONG_SKILL_LIST",
      message: `Very broad skill list (${skills.length} skills). Consider focusing on core strengths.`,
    });
  }

  // 3. Impossible / suspicious total experience
  const totalYears = Number(resume.parsedData?.totalExperienceYears) || 0;
  if (totalYears > 25) {
    penalty += 15;
    flags.push({
      severity: "medium",
      code: "HIGH_EXPERIENCE_OUTLIER",
      message: `Extracted experience (${totalYears} yrs) is unusually high — check for overlapping date ranges.`,
    });
  }

  // 4. Missing education section
  if (education.length === 0) {
    penalty += 8;
    flags.push({
      severity: "low",
      code: "MISSING_EDUCATION",
      message: "No education section detected. Add degree, college, and graduation year.",
    });
  }

  // 5. Very short resume content
  const wordCount = text.split(/\s+/).filter(Boolean).length;
  if (wordCount < 60) {
    penalty += 15;
    flags.push({
      severity: "medium",
      code: "LOW_CONTENT",
      message: `Resume text is very brief (${wordCount} words). Add clear project and experience descriptions.`,
    });
  }

  // 6. Overlapping date years heuristic (e.g., two full roles claiming same start-end span)
  const yearRanges = [];
  for (const exp of experience) {
    const match = String(exp.duration || exp.raw_line || "").match(/(20\d{2})\s*[-–—to]+\s*(20\d{2})/i);
    if (match) {
      yearRanges.push([Number(match[1]), Number(match[2]), exp.role || "Role"]);
    }
  }
  for (let i = 0; i < yearRanges.length; i += 1) {
    for (let j = i + 1; j < yearRanges.length; j += 1) {
      const [s1, e1, r1] = yearRanges[i];
      const [s2, e2, r2] = yearRanges[j];
      if (s1 < e2 && s2 < e1) {
        penalty += 10;
        flags.push({
          severity: "medium",
          code: "OVERLAPPING_DATES",
          message: `Possible overlapping timeline between "${r1}" (${s1}-${e1}) and "${r2}" (${s2}-${e2}).`,
        });
        break;
      }
    }
  }

  const score = Math.max(0, Math.min(100, 100 - penalty));
  const riskLevel = score >= 85 ? "clean" : score >= 60 ? "review" : "flagged";

  return {
    score,
    riskLevel,
    flags,
    checkedAt: new Date(),
  };
};

module.exports = {
  verifyCertificate,
  analyzeGithubProfile,
  runIntegrityCheck,
};

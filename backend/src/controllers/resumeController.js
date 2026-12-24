const fs = require("fs");
const Resume = require("../models/Resume");
const { parseResumeWithAI } = require("../services/aiService");
const {
  verifyCertificate,
  analyzeGithubProfile,
  runIntegrityCheck,
} = require("../services/verificationService");

/**
 * POST /api/resumes/upload (Candidate only)
 * Uploads PDF/DOCX, calls FastAPI /parse to anonymize & extract skills/edu/exp/projects,
 * and saves the result in MongoDB.
 */
const uploadResume = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "Please attach a PDF or DOCX resume file" });
    }

    let aiResult;
    try {
      aiResult = await parseResumeWithAI(req.file.path, req.file.originalname);
    } catch (aiErr) {
      // Automatic Node.js fallback so uploads never fail even if FastAPI/HF Space is sleeping
      try {
        const { parseResumeLocalFallback } = require("../services/localParserFallback");
        aiResult = await parseResumeLocalFallback(req.file.path, req.file.originalname);
      } catch (fallbackErr) {
        if (fs.existsSync(req.file.path)) {
          fs.unlinkSync(req.file.path);
        }
        return res.status(422).json({
          message: fallbackErr.message || "Could not parse the uploaded file.",
        });
      }
    }

    const resume = await Resume.create({
      candidateId: req.user._id,
      originalFileName: req.file.originalname,
      filePath: req.file.path,
      fileType: aiResult.file_type,
      rawText: aiResult.raw_text || "",
      anonymizedText: aiResult.anonymized_text || "",
      parsedData: {
        skills: aiResult.parsed_data?.skills || [],
        education: aiResult.parsed_data?.education || [],
        experience: aiResult.parsed_data?.experience || [],
        totalExperienceYears: aiResult.parsed_data?.total_experience_years || 0,
        projects: aiResult.parsed_data?.projects || [],
      },
      removedPiiFields: aiResult.removed_pii_fields || [],
      warnings: aiResult.warnings || [],
    });

    let fileBuffer = null;
    try {
      fileBuffer = fs.readFileSync(req.file.path);
    } catch {
      fileBuffer = null;
    }
    resume.integrityReport = runIntegrityCheck(resume, fileBuffer);
    await resume.save();

    // Exclude rawText from HTTP response to keep PII protected
    const safeResume = resume.toObject();
    delete safeResume.rawText;

    return res.status(201).json({ resume: safeResume });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/resumes/build (Candidate only)
 * Saves a resume created via the guided Resume Builder form.
 * Personal fields (name, email, phone, location) are kept out of anonymizedText
 * and logged in removedPiiFields so bias mitigation remains enforced.
 */
const buildResumeFromForm = async (req, res, next) => {
  try {
    const {
      title,
      fullName,
      email,
      phone,
      location,
      githubUsername,
      summary,
      skills,
      education,
      experience,
      projects,
    } = req.body;

    const normalizedSkills = [
      ...new Set(
        (Array.isArray(skills) ? skills : String(skills || "").split(","))
          .map((s) => String(s).trim().toLowerCase())
          .filter(Boolean)
      ),
    ];

    const cleanEducation = (Array.isArray(education) ? education : [])
      .filter((e) => e && (e.degree || e.institution))
      .map((e) => {
        const degree = String(e.degree || "").trim();
        const institution = String(e.institution || "").trim();
        const year = String(e.year || "").trim();
        return {
          degree,
          institution,
          year,
          raw_line: [degree, institution, year].filter(Boolean).join(" — "),
        };
      });

    let totalYears = 0;
    const cleanExperience = (Array.isArray(experience) ? experience : [])
      .filter((e) => e && (e.role || e.company))
      .map((e) => {
        const role = String(e.role || "").trim();
        const company = String(e.company || "").trim();
        const duration = String(e.duration || "").trim();
        const years = Math.max(0, Number(e.years) || 0);
        const highlights = String(e.highlights || "").trim();
        totalYears += years;
        return {
          role,
          company,
          duration,
          years,
          raw_line: [role, company, duration, highlights].filter(Boolean).join(" | "),
        };
      });

    const cleanProjects = (Array.isArray(projects) ? projects : [])
      .filter((p) => p && (p.title || p.description))
      .map((p) => ({
        title: String(p.title || "").trim(),
        description: String(p.description || "").trim(),
        tech_stack: [
          ...new Set(
            (Array.isArray(p.techStack) ? p.techStack : String(p.techStack || "").split(","))
              .map((s) => String(s).trim().toLowerCase())
              .filter(Boolean)
          ),
        ],
      }));

    if (normalizedSkills.length === 0 && cleanExperience.length === 0 && cleanProjects.length === 0) {
      return res.status(400).json({
        message: "Please add at least your skills, experience, or a project before saving.",
      });
    }

    // Also include tech stack items from projects inside normalized skills
    const projectSkills = cleanProjects.flatMap((p) => p.tech_stack);
    const allSkills = [...new Set([...normalizedSkills, ...projectSkills])];

    // Build audit log of excluded PII fields
    const removedPiiFields = [];
    if (fullName) removedPiiFields.push("name");
    if (email) removedPiiFields.push("email");
    if (phone) removedPiiFields.push("phone");
    if (location) removedPiiFields.push("address");

    // Build anonymized text (ONLY qualifications — zero PII)
    const anonSections = [];
    if (summary) anonSections.push(`Summary\n${String(summary).trim()}`);
    if (allSkills.length > 0) anonSections.push(`Technical Skills\n${allSkills.join(", ")}`);
    if (cleanEducation.length > 0) {
      anonSections.push(
        `Education\n${cleanEducation.map((e) => e.raw_line).join("\n")}`
      );
    }
    if (cleanExperience.length > 0) {
      anonSections.push(
        `Experience\n${cleanExperience.map((e) => e.raw_line).join("\n")}`
      );
    }
    if (cleanProjects.length > 0) {
      anonSections.push(
        `Projects\n${cleanProjects
          .map((p) => `${p.title}: ${p.description}${p.tech_stack.length ? ` (${p.tech_stack.join(", ")})` : ""}`)
          .join("\n")}`
      );
    }
    const anonymizedText = anonSections.join("\n\n");

    // Raw text includes header (kept private via select: false)
    const headerLines = [fullName, email, phone, location].filter(Boolean).join(" | ");
    const rawText = [headerLines, anonymizedText].filter(Boolean).join("\n\n");

    const fileLabel = String(title || `${fullName || "Builder"} Resume`).trim();

    const resume = await Resume.create({
      candidateId: req.user._id,
      originalFileName: fileLabel.endsWith(".pdf") ? fileLabel : `${fileLabel} (Built)`,
      filePath: "builder://form",
      fileType: "builder",
      source: "builder",
      githubUsername: String(githubUsername || "").trim().replace(/^@/, ""),
      rawText,
      anonymizedText,
      parsedData: {
        skills: allSkills,
        education: cleanEducation,
        experience: cleanExperience,
        totalExperienceYears: Math.round(Math.min(totalYears, 40) * 100) / 100,
        projects: cleanProjects,
      },
      removedPiiFields,
      warnings: [],
    });

    resume.integrityReport = runIntegrityCheck(resume);
    await resume.save();

    const safeResume = resume.toObject();
    delete safeResume.rawText;

    return res.status(201).json({ resume: safeResume });
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/resumes/mine (Candidate only)
 */
const getMyResumes = async (req, res, next) => {
  try {
    const resumes = await Resume.find({ candidateId: req.user._id }).sort({ createdAt: -1 });
    return res.json({ resumes });
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/resumes/:id (Owner candidate or recruiter)
 */
const getResumeById = async (req, res, next) => {
  try {
    const resume = await Resume.findById(req.params.id);
    if (!resume) {
      return res.status(404).json({ message: "Resume not found" });
    }

    if (
      req.user.role === "candidate" &&
      resume.candidateId.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({ message: "Access denied" });
    }

    return res.json({ resume });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/resumes/:id/certificates (Candidate owner only)
 * Adds a certificate and runs automated issuer domain + live link verification.
 */
const addCertificate = async (req, res, next) => {
  try {
    const resume = await Resume.findById(req.params.id);
    if (!resume) return res.status(404).json({ message: "Resume not found" });
    if (resume.candidateId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Access denied" });
    }

    const { title, issuer, credentialId, verificationUrl, issueDate } = req.body;
    if (!title || !issuer) {
      return res.status(400).json({ message: "Certificate title and issuer are required" });
    }

    const verifiedCert = await verifyCertificate({
      title,
      issuer,
      credentialId,
      verificationUrl,
      issueDate,
    });

    resume.certificates.push(verifiedCert);
    await resume.save();

    return res.status(201).json({ resume });
  } catch (err) {
    return next(err);
  }
};

/**
 * DELETE /api/resumes/:id/certificates/:certId (Candidate owner only)
 */
const deleteCertificate = async (req, res, next) => {
  try {
    const resume = await Resume.findById(req.params.id);
    if (!resume) return res.status(404).json({ message: "Resume not found" });
    if (resume.candidateId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Access denied" });
    }

    resume.certificates = resume.certificates.filter(
      (c) => c._id.toString() !== req.params.certId
    );
    await resume.save();
    return res.json({ resume });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/resumes/:id/github (Candidate owner only)
 * Analyzes public GitHub repos via free GitHub REST API and verifies claimed skills.
 */
const verifyGithubForResume = async (req, res, next) => {
  try {
    const resume = await Resume.findById(req.params.id);
    if (!resume) return res.status(404).json({ message: "Resume not found" });
    if (resume.candidateId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Access denied" });
    }

    const username = req.body.username || resume.githubUsername;
    if (!username) {
      return res.status(400).json({ message: "Please provide a GitHub username" });
    }

    let report;
    try {
      report = await analyzeGithubProfile(username, resume.parsedData?.skills || []);
    } catch (ghErr) {
      const status = ghErr.response?.status;
      if (status === 404) {
        return res.status(404).json({ message: "GitHub user not found. Check the username." });
      }
      if (status === 403) {
        return res.status(429).json({ message: "GitHub API rate limit reached. Try again shortly." });
      }
      return res.status(502).json({ message: "Could not reach GitHub API right now." });
    }

    resume.githubUsername = report.username;
    resume.githubReport = report;
    await resume.save();

    return res.json({ resume });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/resumes/:id/integrity (Candidate owner or Recruiter)
 * Re-runs the resume integrity / keyword-stuffing / date-overlap detector.
 */
const checkResumeIntegrity = async (req, res, next) => {
  try {
    const resume = await Resume.findById(req.params.id);
    if (!resume) return res.status(404).json({ message: "Resume not found" });
    if (
      req.user.role === "candidate" &&
      resume.candidateId.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({ message: "Access denied" });
    }

    resume.integrityReport = runIntegrityCheck(resume);
    await resume.save();
    return res.json({ resume });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/resumes/:id/reverse-match (Candidate owner only)
 * Ranks ALL open jobs against a single resume in one click.
 */
const reverseMatchJobs = async (req, res, next) => {
  try {
    const Job = require("../models/Job");
    const { scoreLocalHybrid } = require("../services/innovationService");

    const resume = await Resume.findById(req.params.id);
    if (!resume) return res.status(404).json({ message: "Resume not found" });
    if (resume.candidateId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Access denied" });
    }

    const openJobs = await Job.find({ status: "open" }).populate("recruiterId", "company name");
    const rankedJobs = openJobs
      .map((job) => scoreLocalHybrid(resume, job))
      .sort((a, b) => b.score.total - a.score.total);

    return res.json({
      resumeId: resume._id,
      resumeName: resume.originalFileName,
      totalJobs: rankedJobs.length,
      rankedJobs,
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/resumes/:id/career-paths (Candidate owner only)
 * Career Time Machine: predicts top 3 career paths with missing skills.
 */
const getCareerPaths = async (req, res, next) => {
  try {
    const { predictCareerPaths } = require("../services/advancedService");
    const resume = await Resume.findById(req.params.id);
    if (!resume) return res.status(404).json({ message: "Resume not found" });
    if (resume.candidateId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Access denied" });
    }
    return res.json(predictCareerPaths(resume));
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/resumes/ocr (Candidate only)
 * Saves text extracted from a scanned photo/image resume or non-English resume via OCR.
 */
const saveOcrResume = async (req, res, next) => {
  try {
    const {
      anonymizeFallbackText,
      extractSkillsFromText,
    } = require("../services/finalFeaturesService");

    const { text, originalFileName, language } = req.body;
    const cleanText = String(text || "").trim();
    if (cleanText.length < 15) {
      return res.status(400).json({ message: "OCR text is too short. Please try a clearer image." });
    }

    const { anonymizedText, removedPiiFields } = anonymizeFallbackText(cleanText);
    const skills = extractSkillsFromText(anonymizedText);

    const resume = await Resume.create({
      candidateId: req.user._id,
      originalFileName: String(originalFileName || "scanned_resume.png").trim(),
      filePath: "ocr://client",
      fileType: "ocr",
      source: "upload",
      sourceLanguage: String(language || "eng"),
      rawText: cleanText,
      anonymizedText,
      parsedData: {
        skills,
        education: [],
        experience: [],
        totalExperienceYears: 0,
        projects: [],
      },
      removedPiiFields,
      warnings: ["Extracted via browser OCR (Tesseract.js) — verify details carefully."],
    });

    resume.integrityReport = runIntegrityCheck(resume);
    await resume.save();

    const safeResume = resume.toObject();
    delete safeResume.rawText;

    return res.status(201).json({ resume: safeResume });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  uploadResume,
  buildResumeFromForm,
  getMyResumes,
  getResumeById,
  addCertificate,
  deleteCertificate,
  verifyGithubForResume,
  checkResumeIntegrity,
  reverseMatchJobs,
  getCareerPaths,
  saveOcrResume,
};

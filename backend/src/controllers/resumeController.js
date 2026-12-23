const fs = require("fs");
const Resume = require("../models/Resume");
const { parseResumeWithAI } = require("../services/aiService");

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
      // Remove orphaned file if AI parsing fails
      if (fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      const detail =
        aiErr.response?.data?.detail ||
        "AI parsing service is unavailable. Make sure FastAPI is running on port 8000.";
      return res.status(502).json({ message: detail });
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

    // Exclude rawText from HTTP response to keep PII protected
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

module.exports = { uploadResume, getMyResumes, getResumeById };

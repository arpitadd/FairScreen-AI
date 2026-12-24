const Job = require("../models/Job");

const normalizeSkillList = (skills) => {
  if (!skills) return [];
  const arr = Array.isArray(skills) ? skills : String(skills).split(",");
  return [...new Set(arr.map((s) => String(s).trim().toLowerCase()).filter(Boolean))];
};

/**
 * GET /api/jobs
 * Both recruiters and candidates can browse.
 * Recruiters can pass ?mine=true to see only their own postings.
 */
const listJobs = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role === "recruiter" && req.query.mine === "true") {
      filter.recruiterId = req.user._id;
    } else if (req.user.role === "candidate") {
      filter.status = "open";
    }

    if (req.query.search) {
      const q = String(req.query.search).trim();
      filter.$or = [
        { title: { $regex: q, $options: "i" } },
        { description: { $regex: q, $options: "i" } },
        { requiredSkills: { $regex: q, $options: "i" } },
      ];
    }

    const jobs = await Job.find(filter)
      .populate("recruiterId", "name company")
      .sort({ createdAt: -1 });

    return res.json({ jobs });
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/jobs/:id
 */
const getJobById = async (req, res, next) => {
  try {
    const job = await Job.findById(req.params.id).populate("recruiterId", "name company");
    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }
    return res.json({ job });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/jobs (Recruiter only)
 */
const createJob = async (req, res, next) => {
  try {
    const {
      title,
      description,
      requiredSkills,
      niceToHaveSkills,
      minExperienceYears,
      educationLevel,
      location,
    } = req.body;

    if (!title || !description) {
      return res.status(400).json({ message: "title and description are required" });
    }

    const job = await Job.create({
      recruiterId: req.user._id,
      title: String(title).trim(),
      description: String(description).trim(),
      requiredSkills: normalizeSkillList(requiredSkills),
      niceToHaveSkills: normalizeSkillList(niceToHaveSkills),
      minExperienceYears: Math.max(0, Number(minExperienceYears) || 0),
      educationLevel: educationLevel || "Any",
      location: location || "Remote",
    });

    return res.status(201).json({ job });
  } catch (err) {
    return next(err);
  }
};

/**
 * PATCH /api/jobs/:id (Recruiter owner only)
 */
const updateJob = async (req, res, next) => {
  try {
    const job = await Job.findById(req.params.id);
    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }
    if (job.recruiterId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "You can only update your own job postings" });
    }

    const allowedFields = [
      "title",
      "description",
      "minExperienceYears",
      "educationLevel",
      "location",
      "status",
    ];
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        job[field] = req.body[field];
      }
    }
    if (req.body.requiredSkills !== undefined) {
      job.requiredSkills = normalizeSkillList(req.body.requiredSkills);
    }
    if (req.body.niceToHaveSkills !== undefined) {
      job.niceToHaveSkills = normalizeSkillList(req.body.niceToHaveSkills);
    }

    await job.save();
    return res.json({ job });
  } catch (err) {
    return next(err);
  }
};

/**
 * DELETE /api/jobs/:id (Recruiter owner only)
 */
const deleteJob = async (req, res, next) => {
  try {
    const job = await Job.findById(req.params.id);
    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }
    if (job.recruiterId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "You can only delete your own job postings" });
    }

    await job.deleteOne();
    return res.json({ message: "Job deleted successfully" });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/jobs/check-bias (Recruiter only)
 * Analyzes a job description for exclusionary/gendered language & unrealistic experience.
 */
const checkJobBias = async (req, res, next) => {
  try {
    const { checkJobDescriptionBias } = require("../services/innovationService");
    const result = checkJobDescriptionBias(req.body || {});
    return res.json(result);
  } catch (err) {
    return next(err);
  }
};

module.exports = { listJobs, getJobById, createJob, updateJob, deleteJob, checkJobBias };

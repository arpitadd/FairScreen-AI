const Application = require("../models/Application");
const Job = require("../models/Job");
const Resume = require("../models/Resume");
const { matchResumeWithAI } = require("../services/aiService");
const { applicationsToCsv } = require("../services/csvExport");

const VALID_DECISIONS = [
  "under_review",
  "shortlisted",
  "interview",
  "on_hold",
  "not_selected",
];

/**
 * POST /api/applications (Candidate only)
 * Applies to a job with a chosen resume (or candidate's latest resume).
 * Calls FastAPI /match using ANONYMIZED resume data only.
 */
const applyToJob = async (req, res, next) => {
  try {
    const { jobId, resumeId } = req.body;
    if (!jobId) {
      return res.status(400).json({ message: "jobId is required" });
    }

    const job = await Job.findById(jobId);
    if (!job || job.status !== "open") {
      return res.status(404).json({ message: "Open job not found" });
    }

    const resume = resumeId
      ? await Resume.findOne({ _id: resumeId, candidateId: req.user._id })
      : await Resume.findOne({ candidateId: req.user._id }).sort({ createdAt: -1 });

    if (!resume) {
      return res.status(400).json({
        message: "Please upload a resume before applying to a job",
      });
    }

    let matchResult;
    try {
      matchResult = await matchResumeWithAI({ resume, job });
    } catch {
      // Automatic local hybrid scoring fallback when AI microservice is sleeping/offline
      const { scoreLocalHybrid } = require("../services/innovationService");
      const local = scoreLocalHybrid(resume, job);
      const suggestions = [];
      if (local.missingSkills.length > 0) {
        suggestions.push(
          `Add or highlight experience with these required skills: ${local.missingSkills.slice(0, 5).join(", ")}.`
        );
      }
      if ((resume.parsedData?.projects || []).length === 0) {
        suggestions.push("Add a Projects section with 2–3 relevant projects and their tech stack.");
      }
      if (local.score.experienceScore < 100) {
        suggestions.push("Highlight internships, open-source work, or major projects to bridge the experience gap.");
      }
      matchResult = {
        score: {
          total: local.score.total,
          skill_score: local.score.skillScore,
          semantic_score: local.score.semanticScore,
          experience_score: local.score.experienceScore,
        },
        explanation: {
          matched_skills: local.matchedSkills,
          missing_skills: local.missingSkills,
          nice_to_have_matched: [],
          summary: `Match score ${local.score.total.toFixed(1)}/100 (matched ${local.matchedSkills.length} required skills). Note: Scored using built-in Node fallback while AI microservice wakes up.`,
          breakdown_text: [
            `Skill Match (${local.score.skillScore.toFixed(1)}/100 × 40%)`,
            `Semantic Fit (${local.score.semanticScore.toFixed(1)}/100 × 40%, token-cosine fallback)`,
            `Experience Match (${local.score.experienceScore.toFixed(1)}/100 × 20%)`,
            "Bias Mitigation: Scoring used anonymized text only.",
          ],
          semantic_method: "node-token-cosine-fallback",
        },
        suggestions: suggestions.length ? suggestions : ["Strong match for this role!"],
      };
    }

    const scoreData = {
      total: matchResult.score?.total ?? 0,
      skillScore: matchResult.score?.skill_score ?? 0,
      semanticScore: matchResult.score?.semantic_score ?? 0,
      experienceScore: matchResult.score?.experience_score ?? 0,
    };

    const explanationData = {
      matchedSkills: matchResult.explanation?.matched_skills || [],
      missingSkills: matchResult.explanation?.missing_skills || [],
      niceToHaveMatched: matchResult.explanation?.nice_to_have_matched || [],
      summary: matchResult.explanation?.summary || "",
      breakdownText: matchResult.explanation?.breakdown_text || [],
      semanticMethod: matchResult.explanation?.semantic_method || "",
    };

    // Upsert so re-applying with an updated resume refreshes score & suggestions
    const existing = await Application.findOne({ jobId: job._id, candidateId: req.user._id });
    const statusHistory = existing?.statusHistory?.length
      ? [...existing.statusHistory]
      : [{ status: "under_review", note: "Application submitted and scored by AI", updatedAt: new Date() }];

    const application = await Application.findOneAndUpdate(
      { jobId: job._id, candidateId: req.user._id },
      {
        jobId: job._id,
        candidateId: req.user._id,
        resumeId: resume._id,
        score: scoreData,
        explanation: explanationData,
        suggestions: matchResult.suggestions || [],
        statusHistory,
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    )
      .populate("jobId", "title location requiredSkills minExperienceYears status")
      .populate("resumeId", "originalFileName parsedData removedPiiFields certificates githubReport integrityReport");

    return res.status(201).json({ application });
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/applications/mine (Candidate only)
 */
const getMyApplications = async (req, res, next) => {
  try {
    const applications = await Application.find({ candidateId: req.user._id })
      .populate("jobId", "title location requiredSkills minExperienceYears status recruiterId")
      .populate("resumeId", "originalFileName parsedData removedPiiFields")
      .sort({ createdAt: -1 });

    return res.json({ applications });
  } catch (err) {
    return next(err);
  }
};

/**
 * Helper to fetch & filter ranked applications for a recruiter-owned job.
 */
const fetchFilteredRankedApplications = async (jobId, recruiterId, query) => {
  const job = await Job.findById(jobId);
  if (!job) {
    const err = new Error("Job not found");
    err.statusCode = 404;
    throw err;
  }
  if (job.recruiterId.toString() !== recruiterId.toString()) {
    const err = new Error("You can only view candidates for your own jobs");
    err.statusCode = 403;
    throw err;
  }

  const filter = { jobId: job._id };
  if (query.minScore !== undefined && query.minScore !== "") {
    filter["score.total"] = { $gte: Number(query.minScore) };
  }
  if (query.decision && VALID_DECISIONS.includes(query.decision)) {
    filter.recruiterDecision = query.decision;
  }

  let applications = await Application.find(filter)
    .populate("candidateId", "name email")
    .populate(
      "resumeId",
      "originalFileName parsedData removedPiiFields anonymizedText certificates githubReport integrityReport"
    )
    .sort({ "score.total": -1, createdAt: 1 });

  // Filter by required skill or minimum experience years (stored inside resumeId.parsedData)
  if (query.skill) {
    const skillQuery = String(query.skill).trim().toLowerCase();
    applications = applications.filter((app) =>
      (app.resumeId?.parsedData?.skills || []).some((s) => s.toLowerCase().includes(skillQuery))
    );
  }
  if (query.minExp !== undefined && query.minExp !== "") {
    const minExp = Number(query.minExp);
    applications = applications.filter(
      (app) => (app.resumeId?.parsedData?.totalExperienceYears ?? 0) >= minExp
    );
  }

  return { job, applications };
};

/**
 * GET /api/applications/job/:jobId (Recruiter owner only)
 * Ranked candidate list with filters: minScore, skill, minExp, decision
 */
const getRankedCandidatesForJob = async (req, res, next) => {
  try {
    const { job, applications } = await fetchFilteredRankedApplications(
      req.params.jobId,
      req.user._id,
      req.query
    );
    return res.json({ job, applications });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ message: err.message });
    }
    return next(err);
  }
};

/**
 * GET /api/applications/job/:jobId/export (Recruiter owner only)
 * Download ranked candidate list as CSV
 */
const exportRankedCandidatesCsv = async (req, res, next) => {
  try {
    const { job, applications } = await fetchFilteredRankedApplications(
      req.params.jobId,
      req.user._id,
      req.query
    );
    const csv = applicationsToCsv(applications);
    const safeTitle = job.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="candidates-${safeTitle || "job"}.csv"`);
    return res.status(200).send(csv);
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ message: err.message });
    }
    return next(err);
  }
};

/**
 * GET /api/applications/:id (Owner candidate or job's recruiter)
 */
const getApplicationById = async (req, res, next) => {
  try {
    const application = await Application.findById(req.params.id)
      .populate("jobId")
      .populate("candidateId", "name email")
      .populate(
        "resumeId",
        "originalFileName parsedData removedPiiFields anonymizedText certificates githubReport integrityReport"
      );

    if (!application) {
      return res.status(404).json({ message: "Application not found" });
    }

    const isCandidateOwner =
      application.candidateId?._id.toString() === req.user._id.toString();
    const isRecruiterOwner =
      application.jobId?.recruiterId?.toString() === req.user._id.toString();

    if (!isCandidateOwner && !isRecruiterOwner) {
      return res.status(403).json({ message: "Access denied" });
    }

    return res.json({ application });
  } catch (err) {
    return next(err);
  }
};

/**
 * PATCH /api/applications/:id/decision (Recruiter owner only)
 * Human-in-the-loop final decision update.
 */
const updateDecision = async (req, res, next) => {
  try {
    const { decision, notes } = req.body;
    if (!decision || !VALID_DECISIONS.includes(decision)) {
      return res.status(400).json({
        message: `decision must be one of: ${VALID_DECISIONS.join(", ")}`,
      });
    }

    const application = await Application.findById(req.params.id).populate("jobId");
    if (!application) {
      return res.status(404).json({ message: "Application not found" });
    }
    if (application.jobId?.recruiterId?.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "You can only update decisions for your own jobs" });
    }

    application.recruiterDecision = decision;
    if (notes !== undefined) {
      application.recruiterNotes = String(notes).trim();
    }
    application.statusHistory.push({
      status: decision,
      note: String(notes || `Status updated to ${decision.replace("_", " ")}`).trim(),
      updatedAt: new Date(),
    });
    application.decidedAt = new Date();
    await application.save();

    // Auto-log human vs AI disagreement for transparency & auditability
    try {
      const OverrideLog = require("../models/OverrideLog");
      const aiScore = Number(application.score?.total ?? 0);
      let overrideType = "aligned";
      if (aiScore < 60 && ["shortlisted", "interview"].includes(decision)) {
        overrideType = "promoted_low_ai_score";
      } else if (aiScore >= 70 && decision === "not_selected") {
        overrideType = "rejected_high_ai_score";
      }
      if (overrideType !== "aligned") {
        await OverrideLog.create({
          jobId: application.jobId._id,
          applicationId: application._id,
          recruiterId: req.user._id,
          jobTitle: application.jobId.title || "",
          aiScore,
          humanDecision: decision,
          overrideType,
          reason: String(notes || "").trim(),
        });
      }
    } catch {
      // Non-blocking audit log
    }

    return res.json({ application });
  } catch (err) {
    return next(err);
  }
};

/**
 * PATCH /api/applications/:id/interview (Recruiter owner only)
 * Schedule an interview and automatically set status to "interview".
 */
const scheduleInterview = async (req, res, next) => {
  try {
    const { scheduledAt, mode, meetingLink, location, notes } = req.body;
    if (!scheduledAt) {
      return res.status(400).json({ message: "Interview date & time (scheduledAt) is required" });
    }

    const application = await Application.findById(req.params.id).populate("jobId");
    if (!application) {
      return res.status(404).json({ message: "Application not found" });
    }
    if (application.jobId?.recruiterId?.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "You can only schedule interviews for your own jobs" });
    }

    const validMode = ["online", "in_person", "phone"].includes(mode) ? mode : "online";

    application.interview = {
      scheduledAt: new Date(scheduledAt),
      mode: validMode,
      meetingLink: String(meetingLink || "").trim(),
      location: String(location || "").trim(),
      notes: String(notes || "").trim(),
    };
    application.recruiterDecision = "interview";
    application.statusHistory.push({
      status: "interview",
      note: `Interview scheduled (${validMode.replace("_", " ")}) for ${new Date(scheduledAt).toLocaleString()}`,
      updatedAt: new Date(),
    });
    application.decidedAt = new Date();
    await application.save();

    return res.json({ application });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/applications/job/:jobId/query (Recruiter owner only)
 * Natural-language Recruiter Chat over the candidate pool with exact resume evidence.
 */
const queryJobCandidates = async (req, res, next) => {
  try {
    const { queryCandidatePool } = require("../services/innovationService");
    const { question } = req.body;
    const { applications } = await fetchFilteredRankedApplications(
      req.params.jobId,
      req.user._id,
      {}
    );
    const result = queryCandidatePool(applications, question);
    return res.json(result);
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ message: err.message });
    return next(err);
  }
};

/**
 * POST /api/applications/:id/bias-test (Recruiter owner or Candidate owner)
 * Counterfactual Bias Stress Test: swaps name, gender & college and checks score delta.
 */
const biasStressTestApplication = async (req, res, next) => {
  try {
    const { runBiasStressTest } = require("../services/innovationService");
    const application = await Application.findById(req.params.id)
      .populate("jobId")
      .populate("resumeId");

    if (!application) return res.status(404).json({ message: "Application not found" });

    const isCandidateOwner = application.candidateId.toString() === req.user._id.toString();
    const isRecruiterOwner = application.jobId?.recruiterId?.toString() === req.user._id.toString();
    if (!isCandidateOwner && !isRecruiterOwner) {
      return res.status(403).json({ message: "Access denied" });
    }

    const result = await runBiasStressTest({
      resume: application.resumeId,
      job: application.jobId,
    });
    return res.json(result);
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/applications/:id/ai-interview (Recruiter owner or Candidate owner)
 * Generate tailored interview questions from projects & skill gaps.
 */
const getAiInterviewQuestions = async (req, res, next) => {
  try {
    const { generateInterviewQuestions } = require("../services/innovationService");
    const application = await Application.findById(req.params.id)
      .populate("jobId")
      .populate("resumeId");

    if (!application) return res.status(404).json({ message: "Application not found" });
    const isCandidateOwner = application.candidateId.toString() === req.user._id.toString();
    const isRecruiterOwner = application.jobId?.recruiterId?.toString() === req.user._id.toString();
    if (!isCandidateOwner && !isRecruiterOwner) {
      return res.status(403).json({ message: "Access denied" });
    }

    const questions = generateInterviewQuestions(application);
    return res.json({ questions });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/applications/:id/ai-interview/evaluate (Recruiter or Candidate owner)
 * Evaluate an answer and return a smart follow-up question.
 */
const evaluateAiInterview = async (req, res, next) => {
  try {
    const { evaluateInterviewAnswer } = require("../services/innovationService");
    const evaluation = evaluateInterviewAnswer(req.body || {});
    return res.json(evaluation);
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/applications/job/:jobId/team-builder (Recruiter owner only)
 * Greedy set-cover picking optimal 3-4 candidates covering all project skills.
 */
const buildProjectTeam = async (req, res, next) => {
  try {
    const { buildOptimalTeam } = require("../services/advancedService");
    const { job, applications } = await fetchFilteredRankedApplications(
      req.params.jobId,
      req.user._id,
      {}
    );
    const result = buildOptimalTeam(applications, job, req.body?.teamSize || 3);
    return res.json(result);
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ message: err.message });
    return next(err);
  }
};

/**
 * GET /api/applications/job/:jobId/hidden-gems (Recruiter owner only)
 * Surfaces low-ranked candidates with strong projects/GitHub evidence.
 */
const getHiddenGemsForJob = async (req, res, next) => {
  try {
    const { findHiddenGems } = require("../services/advancedService");
    const { applications } = await fetchFilteredRankedApplications(
      req.params.jobId,
      req.user._id,
      {}
    );
    return res.json(findHiddenGems(applications));
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ message: err.message });
    return next(err);
  }
};

/**
 * GET /api/applications/:id/second-opinion (Recruiter or Candidate owner)
 * Three AI judges (HR, Tech Lead, Hiring Manager) score independently.
 */
const getSecondOpinion = async (req, res, next) => {
  try {
    const { runSecondOpinionPanel } = require("../services/advancedService");
    const application = await Application.findById(req.params.id)
      .populate("jobId")
      .populate("resumeId");
    if (!application) return res.status(404).json({ message: "Application not found" });
    const isCandidateOwner = application.candidateId.toString() === req.user._id.toString();
    const isRecruiterOwner = application.jobId?.recruiterId?.toString() === req.user._id.toString();
    if (!isCandidateOwner && !isRecruiterOwner) {
      return res.status(403).json({ message: "Access denied" });
    }
    return res.json(runSecondOpinionPanel(application));
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/applications/fairness-dashboard (Recruiter only)
 * Synthetic test data comparing Biased ATS vs FairScreen AI shortlisting rates.
 */
const getFairnessDashboard = async (req, res) => {
  const { getSyntheticFairnessDashboard } = require("../services/advancedService");
  return res.json(getSyntheticFairnessDashboard());
};

/**
 * GET /api/applications/:id/why-not-me (Candidate owner only)
 * Strictly self-only evidence-based explanation (zero other applicant data).
 */
const getWhyNotMe = async (req, res, next) => {
  try {
    const { buildWhyNotMeExplanation } = require("../services/finalFeaturesService");
    const application = await Application.findById(req.params.id)
      .populate("jobId")
      .populate("resumeId");
    if (!application) return res.status(404).json({ message: "Application not found" });
    if (application.candidateId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Access denied" });
    }
    return res.json(buildWhyNotMeExplanation(application));
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/applications/:id/project-quiz (Recruiter or Candidate owner)
 * Project deep-dive quiz only the real builder can answer comfortably.
 */
const getProjectDeepDiveQuiz = async (req, res, next) => {
  try {
    const { generateProjectDeepDiveQuiz } = require("../services/finalFeaturesService");
    const application = await Application.findById(req.params.id)
      .populate("jobId")
      .populate("resumeId");
    if (!application) return res.status(404).json({ message: "Application not found" });
    const isCandidateOwner = application.candidateId.toString() === req.user._id.toString();
    const isRecruiterOwner = application.jobId?.recruiterId?.toString() === req.user._id.toString();
    if (!isCandidateOwner && !isRecruiterOwner) {
      return res.status(403).json({ message: "Access denied" });
    }
    return res.json(generateProjectDeepDiveQuiz(application.resumeId));
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/applications/override-logs (Recruiter only)
 * Recruiter disagreement log showing where humans overrode the AI's ranking.
 */
const getOverrideLogs = async (req, res, next) => {
  try {
    const OverrideLog = require("../models/OverrideLog");
    const logs = await OverrideLog.find({ recruiterId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(50);

    const promotedCount = logs.filter((l) => l.overrideType === "promoted_low_ai_score").length;
    const rejectedCount = logs.filter((l) => l.overrideType === "rejected_high_ai_score").length;

    return res.json({
      totalOverrides: logs.length,
      promotedCount,
      rejectedCount,
      logs,
    });
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/applications/:id/confidence (Recruiter or Candidate owner)
 */
const getConfidenceMeter = async (req, res, next) => {
  try {
    const { computeConfidenceMeter } = require("../services/finalFeaturesService");
    const application = await Application.findById(req.params.id)
      .populate("jobId")
      .populate("resumeId");
    if (!application) return res.status(404).json({ message: "Application not found" });
    return res.json(computeConfidenceMeter(application.resumeId));
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/applications/email-intake (Recruiter only)
 * Pulls a resume email from a test inbox, extracts skills, strips PII, scores it
 * against the target job, and saves it straight to the ranked candidate list!
 */
const ingestEmailResume = async (req, res, next) => {
  try {
    const bcrypt = require("bcryptjs");
    const User = require("../models/User");
    const { anonymizeFallbackText, extractSkillsFromText } = require("../services/finalFeaturesService");
    const { runIntegrityCheck } = require("../services/verificationService");
    const { scoreLocalHybrid } = require("../services/innovationService");

    const { jobId, senderName, senderEmail, subject, body } = req.body;
    if (!jobId || !senderEmail || !body) {
      return res.status(400).json({ message: "jobId, senderEmail, and body are required" });
    }

    const job = await Job.findById(jobId);
    if (!job || job.recruiterId.toString() !== req.user._id.toString()) {
      return res.status(404).json({ message: "Job not found or access denied" });
    }

    const cleanEmail = String(senderEmail).trim().toLowerCase();
    let candidate = await User.findOne({ email: cleanEmail });
    if (!candidate) {
      const passwordHash = await bcrypt.hash(`email-intake-${Date.now()}`, 10);
      candidate = await User.create({
        name: String(senderName || cleanEmail.split("@")[0]).trim(),
        email: cleanEmail,
        passwordHash,
        role: "candidate",
      });
    }

    const { anonymizedText, removedPiiFields } = anonymizeFallbackText(body);
    const skills = extractSkillsFromText(anonymizedText);

    const resume = await Resume.create({
      candidateId: candidate._id,
      originalFileName: `${subject || "Email Resume"} (Email Intake)`,
      filePath: "email://inbox",
      fileType: "builder",
      source: "email_intake",
      rawText: String(body),
      anonymizedText,
      parsedData: {
        skills,
        education: [],
        experience: [],
        totalExperienceYears: 0,
        projects: [],
      },
      removedPiiFields: [...new Set(["name", ...removedPiiFields])],
      warnings: ["Pulled automatically from Email Intake inbox."],
    });
    resume.integrityReport = runIntegrityCheck(resume);
    await resume.save();

    const scored = scoreLocalHybrid(resume, job);
    const application = await Application.findOneAndUpdate(
      { jobId: job._id, candidateId: candidate._id },
      {
        jobId: job._id,
        candidateId: candidate._id,
        resumeId: resume._id,
        score: scored.score,
        explanation: {
          matchedSkills: scored.matchedSkills,
          missingSkills: scored.missingSkills,
          niceToHaveMatched: [],
          summary: `Auto-screened from Email Intake (${scored.score.total}/100). Matched ${scored.matchedSkills.length} required skills.`,
          breakdownText: [
            `Source: Automated Email Intake (${cleanEmail})`,
            `Skill Match: ${scored.score.skillScore}/100 × 40%`,
            `Semantic Fit: ${scored.score.semanticScore}/100 × 40%`,
            `Experience: ${scored.score.experienceScore}/100 × 20%`,
          ],
          semanticMethod: "email-intake-local",
        },
        suggestions: scored.missingSkills.length
          ? [`Highlight experience with: ${scored.missingSkills.join(", ")}.`]
          : ["Strong match pulled from email intake!"],
        statusHistory: [
          {
            status: "under_review",
            note: `Auto-ingested from email (${subject || "resume"})`,
            updatedAt: new Date(),
          },
        ],
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    )
      .populate("candidateId", "name email")
      .populate("jobId", "title");

    return res.status(201).json({ application, extractedSkills: skills });
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/applications/job/:jobId/duplicates (Recruiter owner only)
 * Spots repeat email submissions & near-identical project/resume wording.
 */
const getDuplicateFlagsForJob = async (req, res, next) => {
  try {
    const { detectDuplicateApplications } = require("../services/enterpriseService");
    const { applications } = await fetchFilteredRankedApplications(
      req.params.jobId,
      req.user._id,
      {}
    );
    return res.json(detectDuplicateApplications(applications));
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ message: err.message });
    return next(err);
  }
};

/**
 * POST /api/applications/:id/request-slot (Candidate owner only)
 * Shortlisted candidate picks a preferred time slot & drafts the invite for recruiter approval.
 */
const requestInterviewSlot = async (req, res, next) => {
  try {
    const { buildInterviewInviteDraft } = require("../services/enterpriseService");
    const { slotDate, mode, notes } = req.body;
    if (!slotDate) {
      return res.status(400).json({ message: "Please select a preferred date & time" });
    }

    const application = await Application.findById(req.params.id)
      .populate("jobId")
      .populate("candidateId", "name email");
    if (!application) return res.status(404).json({ message: "Application not found" });
    if (application.candidateId?._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Access denied" });
    }

    const validMode = ["online", "in_person", "phone"].includes(mode) ? mode : "online";
    const draft = buildInterviewInviteDraft({
      candidateName: application.candidateId?.name,
      jobTitle: application.jobId?.title,
      company: "",
      slotDate,
      mode: validMode,
      meetingLink: application.interview?.meetingLink || "",
      notes: notes || "",
    });

    application.interview = {
      ...(application.interview || {}),
      candidateRequestedSlot: new Date(slotDate),
      mode: validMode,
      notes: String(notes || "").trim(),
      inviteDraft: draft,
      inviteApproved: false,
    };
    application.statusHistory.push({
      status: application.recruiterDecision,
      note: `Candidate requested interview slot: ${new Date(slotDate).toLocaleString()}`,
      updatedAt: new Date(),
    });
    await application.save();

    return res.json({ application });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/applications/:id/approve-invite (Recruiter owner only)
 * Approves the drafted invite & confirms the candidate's selected slot!
 */
const approveInterviewInvite = async (req, res, next) => {
  try {
    const application = await Application.findById(req.params.id).populate("jobId");
    if (!application) return res.status(404).json({ message: "Application not found" });
    if (application.jobId?.recruiterId?.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Access denied" });
    }

    const { meetingLink, inviteDraft } = req.body;
    const confirmedDate = application.interview?.candidateRequestedSlot || application.interview?.scheduledAt;
    if (!confirmedDate) {
      return res.status(400).json({ message: "No requested slot found to approve" });
    }

    application.interview.scheduledAt = confirmedDate;
    application.interview.inviteApproved = true;
    if (meetingLink !== undefined) application.interview.meetingLink = String(meetingLink).trim();
    if (inviteDraft !== undefined) application.interview.inviteDraft = String(inviteDraft);
    application.recruiterDecision = "interview";
    application.statusHistory.push({
      status: "interview",
      note: `Recruiter approved invite for ${new Date(confirmedDate).toLocaleString()}`,
      updatedAt: new Date(),
    });
    application.decidedAt = new Date();
    await application.save();

    return res.json({ application });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  applyToJob,
  getMyApplications,
  getRankedCandidatesForJob,
  exportRankedCandidatesCsv,
  getApplicationById,
  updateDecision,
  scheduleInterview,
  queryJobCandidates,
  biasStressTestApplication,
  getAiInterviewQuestions,
  evaluateAiInterview,
  buildProjectTeam,
  getHiddenGemsForJob,
  getSecondOpinion,
  getFairnessDashboard,
  getWhyNotMe,
  getProjectDeepDiveQuiz,
  getOverrideLogs,
  getConfidenceMeter,
  ingestEmailResume,
  getDuplicateFlagsForJob,
  requestInterviewSlot,
  approveInterviewInvite,
};

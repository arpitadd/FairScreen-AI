const express = require("express");
const {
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
} = require("../controllers/applicationController");
const { protect, authorize } = require("../middleware/auth");

const router = express.Router();

router.use(protect);

// Specific paths BEFORE /:id
router.post("/", authorize("candidate"), applyToJob);
router.get("/mine", authorize("candidate"), getMyApplications);
router.get("/fairness-dashboard", authorize("recruiter"), getFairnessDashboard);
router.get("/job/:jobId/export", authorize("recruiter"), exportRankedCandidatesCsv);
router.post("/job/:jobId/query", authorize("recruiter"), queryJobCandidates);
router.post("/job/:jobId/team-builder", authorize("recruiter"), buildProjectTeam);
router.get("/job/:jobId/hidden-gems", authorize("recruiter"), getHiddenGemsForJob);
router.get("/job/:jobId", authorize("recruiter"), getRankedCandidatesForJob);

router.get("/:id", getApplicationById);
router.patch("/:id/decision", authorize("recruiter"), updateDecision);
router.patch("/:id/interview", authorize("recruiter"), scheduleInterview);
router.post("/:id/bias-test", biasStressTestApplication);
router.get("/:id/ai-interview", getAiInterviewQuestions);
router.post("/:id/ai-interview/evaluate", evaluateAiInterview);
router.get("/:id/second-opinion", getSecondOpinion);

module.exports = router;

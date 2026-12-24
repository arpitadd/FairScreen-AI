const express = require("express");
const {
  applyToJob,
  getMyApplications,
  getRankedCandidatesForJob,
  exportRankedCandidatesCsv,
  getApplicationById,
  updateDecision,
  scheduleInterview,
} = require("../controllers/applicationController");
const { protect, authorize } = require("../middleware/auth");

const router = express.Router();

router.use(protect);

// Specific paths BEFORE /:id
router.post("/", authorize("candidate"), applyToJob);
router.get("/mine", authorize("candidate"), getMyApplications);
router.get("/job/:jobId/export", authorize("recruiter"), exportRankedCandidatesCsv);
router.get("/job/:jobId", authorize("recruiter"), getRankedCandidatesForJob);

router.get("/:id", getApplicationById);
router.patch("/:id/decision", authorize("recruiter"), updateDecision);
router.patch("/:id/interview", authorize("recruiter"), scheduleInterview);

module.exports = router;

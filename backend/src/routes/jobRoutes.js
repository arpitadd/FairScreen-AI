const express = require("express");
const {
  listJobs,
  getJobById,
  createJob,
  updateJob,
  deleteJob,
} = require("../controllers/jobController");
const { protect, authorize } = require("../middleware/auth");

const router = express.Router();

router.use(protect);

router.get("/", listJobs);
router.get("/:id", getJobById);
router.post("/", authorize("recruiter"), createJob);
router.patch("/:id", authorize("recruiter"), updateJob);
router.delete("/:id", authorize("recruiter"), deleteJob);

module.exports = router;

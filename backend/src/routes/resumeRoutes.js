const express = require("express");
const {
  uploadResume,
  buildResumeFromForm,
  getMyResumes,
  getResumeById,
} = require("../controllers/resumeController");
const { protect, authorize } = require("../middleware/auth");
const upload = require("../middleware/upload");

const router = express.Router();

router.use(protect);

router.post("/upload", authorize("candidate"), upload.single("resume"), uploadResume);
router.post("/build", authorize("candidate"), buildResumeFromForm);
router.get("/mine", authorize("candidate"), getMyResumes);
router.get("/:id", getResumeById);

module.exports = router;

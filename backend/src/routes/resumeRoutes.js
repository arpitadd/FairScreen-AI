const express = require("express");
const {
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
} = require("../controllers/resumeController");
const { protect, authorize } = require("../middleware/auth");
const upload = require("../middleware/upload");

const router = express.Router();

router.use(protect);

router.post("/upload", authorize("candidate"), upload.single("resume"), uploadResume);
router.post("/build", authorize("candidate"), buildResumeFromForm);
router.post("/ocr", authorize("candidate"), saveOcrResume);
router.get("/mine", authorize("candidate"), getMyResumes);

router.post("/:id/certificates", authorize("candidate"), addCertificate);
router.delete("/:id/certificates/:certId", authorize("candidate"), deleteCertificate);
router.post("/:id/github", authorize("candidate"), verifyGithubForResume);
router.post("/:id/integrity", checkResumeIntegrity);
router.post("/:id/reverse-match", authorize("candidate"), reverseMatchJobs);
router.get("/:id/career-paths", authorize("candidate"), getCareerPaths);

router.get("/:id", getResumeById);

module.exports = router;

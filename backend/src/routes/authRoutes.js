const express = require("express");
const { register, login, getMe, updateRetention, deleteMyData } = require("../controllers/authController");
const { protect } = require("../middleware/auth");

const router = express.Router();

router.post("/register", register);
router.post("/login", login);
router.get("/me", protect, getMe);
router.patch("/me/retention", protect, updateRetention);
router.delete("/me/data", protect, deleteMyData);

module.exports = router;

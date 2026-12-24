const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const env = require("../config/env");

const signToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });

const sanitizeUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  company: user.company,
  dataRetentionDays: user.dataRetentionDays || 90,
  createdAt: user.createdAt,
});

/**
 * POST /api/auth/register
 */
const register = async (req, res, next) => {
  try {
    const { name, email, password, role, company } = req.body;

    if (!name || !email || !password || !role) {
      return res.status(400).json({
        message: "name, email, password, and role are required",
      });
    }
    if (!["recruiter", "candidate"].includes(role)) {
      return res.status(400).json({
        message: "role must be either 'recruiter' or 'candidate'",
      });
    }
    if (String(password).length < 6) {
      return res.status(400).json({
        message: "Password must be at least 6 characters",
      });
    }

    const existing = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ message: "An account with this email already exists" });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(String(password), salt);

    const user = await User.create({
      name: String(name).trim(),
      email: String(email).toLowerCase().trim(),
      passwordHash,
      role,
      company: role === "recruiter" ? String(company || "").trim() : "",
    });

    const token = signToken(user);
    return res.status(201).json({ token, user: sanitizeUser(user) });
  } catch (err) {
    return next(err);
  }
};

/**
 * POST /api/auth/login
 */
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "email and password are required" });
    }

    const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select(
      "+passwordHash"
    );
    if (!user || !(await user.matchPassword(String(password)))) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const token = signToken(user);
    return res.json({ token, user: sanitizeUser(user) });
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/auth/me
 */
const getMe = async (req, res) => {
  return res.json({ user: sanitizeUser(req.user) });
};

/**
 * PATCH /api/auth/me/retention (Authenticated)
 * Update candidate auto-delete retention period (30, 90, 180, or 365 days).
 */
const updateRetention = async (req, res, next) => {
  try {
    const Resume = require("../models/Resume");
    const days = Number(req.body?.days);
    if (![30, 90, 180, 365].includes(days)) {
      return res.status(400).json({ message: "Retention period must be 30, 90, 180, or 365 days" });
    }

    req.user.dataRetentionDays = days;
    await req.user.save();

    const newExpiry = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    await Resume.updateMany({ candidateId: req.user._id }, { $set: { expiresAt: newExpiry } });

    return res.json({ user: sanitizeUser(req.user), resumesExpireAt: newExpiry });
  } catch (err) {
    return next(err);
  }
};

/**
 * DELETE /api/auth/me/data (Authenticated)
 * Privacy control: delete resumes only (?scope=resumes) or entire account & all data.
 */
const deleteMyData = async (req, res, next) => {
  try {
    const Resume = require("../models/Resume");
    const Application = require("../models/Application");
    const OverrideLog = require("../models/OverrideLog");
    const scope = req.query.scope || "account";

    if (scope === "resumes") {
      await Resume.deleteMany({ candidateId: req.user._id });
      return res.json({ message: "All your uploaded resumes have been permanently deleted." });
    }

    const userApps = await Application.find({ candidateId: req.user._id }).select("_id");
    const appIds = userApps.map((a) => a._id);
    if (appIds.length > 0) {
      await OverrideLog.deleteMany({ applicationId: { $in: appIds } });
    }
    await Application.deleteMany({ candidateId: req.user._id });
    await Resume.deleteMany({ candidateId: req.user._id });
    await User.findByIdAndDelete(req.user._id);

    return res.json({ message: "Your account and all associated data have been permanently deleted." });
  } catch (err) {
    return next(err);
  }
};

module.exports = { register, login, getMe, updateRetention, deleteMyData };

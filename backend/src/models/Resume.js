const mongoose = require("mongoose");

const educationSchema = new mongoose.Schema(
  {
    degree: { type: String, default: "" },
    institution: { type: String, default: "" },
    year: { type: String, default: "" },
    raw_line: { type: String, default: "" },
  },
  { _id: false }
);

const experienceSchema = new mongoose.Schema(
  {
    role: { type: String, default: "" },
    company: { type: String, default: "" },
    duration: { type: String, default: "" },
    years: { type: Number, default: 0 },
    raw_line: { type: String, default: "" },
  },
  { _id: false }
);

const projectSchema = new mongoose.Schema(
  {
    title: { type: String, default: "" },
    description: { type: String, default: "" },
    tech_stack: { type: [String], default: [] },
  },
  { _id: false }
);

const certificateSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    issuer: { type: String, required: true, trim: true },
    credentialId: { type: String, default: "", trim: true },
    verificationUrl: { type: String, default: "", trim: true },
    issueDate: { type: String, default: "", trim: true },
    status: {
      type: String,
      enum: ["verified", "needs_review", "invalid_link", "unverified"],
      default: "unverified",
    },
    statusReason: { type: String, default: "" },
    trustedDomain: { type: Boolean, default: false },
    urlReachable: { type: Boolean, default: false },
    checkedAt: { type: Date, default: null },
  },
  { _id: true }
);

const githubReportSchema = new mongoose.Schema(
  {
    username: { type: String, default: "" },
    profileUrl: { type: String, default: "" },
    publicRepos: { type: Number, default: 0 },
    totalStars: { type: Number, default: 0 },
    followers: { type: Number, default: 0 },
    topLanguages: { type: [String], default: [] },
    verifiedSkills: { type: [String], default: [] },
    unverifiedSkills: { type: [String], default: [] },
    sampleRepos: {
      type: [
        {
          name: String,
          language: String,
          stars: Number,
          url: String,
          description: String,
        },
      ],
      default: [],
    },
    checkedAt: { type: Date, default: null },
  },
  { _id: false }
);

const integrityFlagSchema = new mongoose.Schema(
  {
    severity: { type: String, enum: ["low", "medium", "high"], default: "low" },
    code: { type: String, default: "" },
    message: { type: String, default: "" },
  },
  { _id: false }
);

const resumeSchema = new mongoose.Schema(
  {
    candidateId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    originalFileName: {
      type: String,
      required: true,
    },
    filePath: {
      type: String,
      required: true,
    },
    fileType: {
      type: String,
      enum: ["pdf", "docx", "builder", "ocr"],
      required: true,
    },
    sourceLanguage: {
      type: String,
      default: "eng",
      trim: true,
    },
    githubUsername: {
      type: String,
      trim: true,
      default: "",
    },
    source: {
      type: String,
      enum: ["upload", "builder", "email_intake"],
      default: "upload",
    },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
    },
    rawText: {
      type: String,
      default: "",
      select: false, // Keep raw PII text private unless explicitly requested
    },
    anonymizedText: {
      type: String,
      default: "",
    },
    parsedData: {
      skills: { type: [String], default: [] },
      education: { type: [educationSchema], default: [] },
      experience: { type: [experienceSchema], default: [] },
      totalExperienceYears: { type: Number, default: 0 },
      projects: { type: [projectSchema], default: [] },
    },
    removedPiiFields: {
      type: [String],
      default: [],
    },
    warnings: {
      type: [String],
      default: [],
    },
    certificates: {
      type: [certificateSchema],
      default: [],
    },
    githubReport: {
      type: githubReportSchema,
      default: null,
    },
    integrityReport: {
      score: { type: Number, default: 100 },
      riskLevel: { type: String, enum: ["clean", "review", "flagged"], default: "clean" },
      flags: { type: [integrityFlagSchema], default: [] },
      checkedAt: { type: Date, default: null },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Resume", resumeSchema);

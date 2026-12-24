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
      enum: ["pdf", "docx", "builder"],
      required: true,
    },
    githubUsername: {
      type: String,
      trim: true,
      default: "",
    },
    source: {
      type: String,
      enum: ["upload", "builder"],
      default: "upload",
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
  },
  { timestamps: true }
);

module.exports = mongoose.model("Resume", resumeSchema);

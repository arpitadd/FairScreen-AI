const mongoose = require("mongoose");

const applicationSchema = new mongoose.Schema(
  {
    jobId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Job",
      required: true,
    },
    candidateId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    resumeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Resume",
      required: true,
    },
    score: {
      total: { type: Number, default: 0, min: 0, max: 100 },
      skillScore: { type: Number, default: 0, min: 0, max: 100 },
      semanticScore: { type: Number, default: 0, min: 0, max: 100 },
      experienceScore: { type: Number, default: 0, min: 0, max: 100 },
    },
    explanation: {
      matchedSkills: { type: [String], default: [] },
      missingSkills: { type: [String], default: [] },
      niceToHaveMatched: { type: [String], default: [] },
      summary: { type: String, default: "" },
      breakdownText: { type: [String], default: [] },
      semanticMethod: { type: String, default: "" },
    },
    suggestions: {
      type: [String],
      default: [],
    },
    // Human-in-the-loop: system NEVER auto-rejects; always starts as "under_review"
    recruiterDecision: {
      type: String,
      enum: ["under_review", "shortlisted", "interview", "on_hold", "not_selected"],
      default: "under_review",
    },
    recruiterNotes: {
      type: String,
      default: "",
      maxlength: 1000,
    },
    interview: {
      scheduledAt: { type: Date, default: null },
      mode: { type: String, enum: ["online", "in_person", "phone", ""], default: "" },
      meetingLink: { type: String, default: "", trim: true },
      location: { type: String, default: "", trim: true },
      notes: { type: String, default: "", trim: true },
      candidateRequestedSlot: { type: Date, default: null },
      inviteDraft: { type: String, default: "" },
      inviteApproved: { type: Boolean, default: false },
    },
    statusHistory: {
      type: [
        {
          status: { type: String, required: true },
          note: { type: String, default: "" },
          updatedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    decidedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// Prevent duplicate applications for the same job + candidate
applicationSchema.index({ jobId: 1, candidateId: 1 }, { unique: true });

module.exports = mongoose.model("Application", applicationSchema);

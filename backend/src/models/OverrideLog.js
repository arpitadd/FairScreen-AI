const mongoose = require("mongoose");

const overrideLogSchema = new mongoose.Schema(
  {
    jobId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Job",
      required: true,
    },
    applicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Application",
      required: true,
    },
    recruiterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    jobTitle: { type: String, default: "" },
    aiScore: { type: Number, required: true },
    humanDecision: { type: String, required: true },
    overrideType: {
      type: String,
      enum: ["promoted_low_ai_score", "rejected_high_ai_score", "aligned"],
      required: true,
    },
    reason: { type: String, default: "", trim: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model("OverrideLog", overrideLogSchema);

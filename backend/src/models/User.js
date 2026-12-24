const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      maxlength: 100,
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false, // Never return password hash in queries by default
    },
    role: {
      type: String,
      enum: ["recruiter", "candidate"],
      required: [true, "Role must be recruiter or candidate"],
    },
    company: {
      type: String,
      trim: true,
      default: "",
    },
    dataRetentionDays: {
      type: Number,
      default: 90,
      enum: [30, 90, 180, 365],
    },
  },
  { timestamps: true }
);

userSchema.methods.matchPassword = async function (plainPassword) {
  return bcrypt.compare(plainPassword, this.passwordHash);
};

module.exports = mongoose.model("User", userSchema);

const fs = require("fs");
const axios = require("axios");
const FormData = require("form-data");
const env = require("../config/env");

const aiClient = axios.create({
  baseURL: env.aiServiceUrl,
  timeout: 12000, // Fast timeout so Node fallback kicks in cleanly if AI service is sleeping
});

/**
 * Send a PDF/DOCX file to FastAPI POST /parse.
 */
const parseResumeWithAI = async (filePath, originalFileName) => {
  const formData = new FormData();
  formData.append("file", fs.createReadStream(filePath), {
    filename: originalFileName,
  });

  const { data } = await aiClient.post("/parse", formData, {
    headers: formData.getHeaders(),
    maxBodyLength: Infinity,
  });
  return data;
};

/**
 * Send ANONYMIZED resume data + job posting to FastAPI POST /match.
 * Note: name, email, gender, age, photo, and address are NEVER included here.
 */
const matchResumeWithAI = async ({ resume, job }) => {
  const payload = {
    anonymized_text: resume.anonymizedText,
    candidate_skills: resume.parsedData?.skills || [],
    candidate_experience_years: resume.parsedData?.totalExperienceYears || 0,
    candidate_education_count: (resume.parsedData?.education || []).length,
    candidate_projects_count: (resume.parsedData?.projects || []).length,
    job_title: job.title,
    job_description: job.description,
    required_skills: job.requiredSkills || [],
    nice_to_have_skills: job.niceToHaveSkills || [],
    min_experience_years: job.minExperienceYears || 0,
  };

  const { data } = await aiClient.post("/match", payload);
  return data;
};

module.exports = { parseResumeWithAI, matchResumeWithAI };

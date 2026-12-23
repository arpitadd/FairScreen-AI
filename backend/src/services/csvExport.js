const escapeCsvCell = (value) => {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

const applicationsToCsv = (applications) => {
  const headers = [
    "Rank",
    "Candidate Name",
    "Candidate Email",
    "Total Score",
    "Skill Score",
    "Semantic Score",
    "Experience Score",
    "Experience Years",
    "Matched Skills",
    "Missing Skills",
    "Recruiter Decision",
    "Recruiter Notes",
  ];

  const rows = applications.map((app, index) => [
    index + 1,
    app.candidateId?.name || "Anonymous",
    app.candidateId?.email || "",
    app.score?.total ?? 0,
    app.score?.skillScore ?? 0,
    app.score?.semanticScore ?? 0,
    app.score?.experienceScore ?? 0,
    app.resumeId?.parsedData?.totalExperienceYears ?? 0,
    (app.explanation?.matchedSkills || []).join("; "),
    (app.explanation?.missingSkills || []).join("; "),
    app.recruiterDecision || "under_review",
    app.recruiterNotes || "",
  ]);

  return [headers, ...rows]
    .map((row) => row.map(escapeCsvCell).join(","))
    .join("\r\n");
};

module.exports = { applicationsToCsv };

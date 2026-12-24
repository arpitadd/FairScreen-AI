/**
 * Enterprise operational features (100% free, zero paid APIs):
 * - Duplicate / near-identical project & resume plagiarism detector (Jaccard similarity)
 * - Candidate slot picker -> drafted recruiter interview invite text
 */

const tokenize = (str = "") =>
  new Set(
    String(str)
      .toLowerCase()
      .split(/[^a-z0-9.+#]+/)
      .filter((w) => w.length > 2)
  );

const jaccardSimilarity = (setA, setB) => {
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
};

/**
 * Compare pairs of applications to spot repeat emails or near-identical
 * project descriptions / copied resumes.
 */
const detectDuplicateApplications = (applications) => {
  const duplicates = [];

  // Check duplicate emails (same candidate email appearing more than once)
  const byEmail = {};
  for (const app of applications) {
    const email = (app.candidateId?.email || "").toLowerCase();
    if (!email) continue;
    byEmail[email] = byEmail[email] || [];
    byEmail[email].push(app);
  }
  for (const [email, list] of Object.entries(byEmail)) {
    if (list.length > 1) {
      duplicates.push({
        type: "repeat_email",
        severity: "high",
        similarityPct: 100,
        candidateA: list[0].candidateId?.name || email,
        candidateB: list[1].candidateId?.name || email,
        reason: `Repeat application from the same email (${email}) — ${list.length} submissions.`,
      });
    }
  }

  // Pairwise similarity on anonymized text & project descriptions
  for (let i = 0; i < applications.length; i += 1) {
    const a = applications[i];
    const aProj = (a.resumeId?.parsedData?.projects || [])
      .map((p) => `${p.title} ${p.description}`)
      .join(" ");
    const aTokens = tokenize(aProj.length > 30 ? aProj : a.resumeId?.anonymizedText || "");

    for (let j = i + 1; j < applications.length; j += 1) {
      const b = applications[j];
      if (a._id.toString() === b._id.toString()) continue;
      const bProj = (b.resumeId?.parsedData?.projects || [])
        .map((p) => `${p.title} ${p.description}`)
        .join(" ");
      const bTokens = tokenize(bProj.length > 30 ? bProj : b.resumeId?.anonymizedText || "");

      const sim = jaccardSimilarity(aTokens, bTokens);
      if (sim >= 0.65) {
        duplicates.push({
          type: "similar_content",
          severity: sim >= 0.85 ? "high" : "medium",
          similarityPct: Math.round(sim * 100),
          candidateA: a.candidateId?.name || "Candidate A",
          candidateB: b.candidateId?.name || "Candidate B",
          applicationA: a._id,
          applicationB: b._id,
          reason: `${Math.round(sim * 100)}% overlapping wording in project descriptions / resume text. Flagged for human review.`,
        });
      }
    }
  }

  return {
    totalFlags: duplicates.length,
    duplicates,
  };
};

/**
 * Draft a polite interview invite message when a shortlisted candidate picks a time slot.
 */
const buildInterviewInviteDraft = ({ candidateName, jobTitle, company, slotDate, mode, meetingLink, notes }) => {
  const formatted = new Date(slotDate).toLocaleString();
  const modeLabel = mode === "in_person" ? "In-Person" : mode === "phone" ? "Phone Call" : "Online Video Call";
  return [
    `Subject: Interview Invitation — ${jobTitle}${company ? ` at ${company}` : ""}`,
    ``,
    `Hi ${candidateName || "Candidate"},`,
    ``,
    `Thank you for selecting your preferred time slot for the ${jobTitle} interview.`,
    `• Date & Time: ${formatted}`,
    `• Format: ${modeLabel}`,
    meetingLink ? `• Meeting Link: ${meetingLink}` : `• Meeting Link: [Add link before sending]`,
    notes ? `• Notes: ${notes}` : ``,
    ``,
    `Please reply to confirm your availability. Looking forward to speaking with you!`,
    ``,
    `Best regards,`,
    `${company || "Hiring Team"}`,
  ]
    .filter((line) => line !== undefined)
    .join("\n");
};

module.exports = {
  detectDuplicateApplications,
  buildInterviewInviteDraft,
};

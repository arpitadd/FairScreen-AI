const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const { extractSkillsFromText } = require("./finalFeaturesService");

/**
 * Pure-Node zlib fallback to extract text from FlateDecode PDF streams
 * when pdf-parse@1.1.1 encounters a newer XRef table format.
 */
const extractTextFromPdfStreams = (buffer) => {
  const raw = buffer.toString("latin1");
  const lines = [];
  const streamRe = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match;
  while ((match = streamRe.exec(raw)) !== null) {
    const streamBuf = Buffer.from(match[1], "latin1");
    let decoded = "";
    try {
      decoded = zlib.inflateSync(streamBuf).toString("latin1");
    } catch {
      decoded = match[1];
    }
    const tjMatches = decoded.match(/\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj/g) || [];
    for (const m of tjMatches) {
      const inner = m
        .replace(/^\(|\)\s*Tj$/g, "")
        .replace(/\\n/g, "\n")
        .replace(/\\r/g, "")
        .replace(/\\([()\\])/g, "$1")
        .trim();
      if (inner) lines.push(inner);
    }
    const tjArrMatches = decoded.match(/\[([\s\S]*?)\]\s*TJ/g) || [];
    for (const arr of tjArrMatches) {
      const parenParts = arr.match(/\(([^()\\]*(?:\\.[^()\\]*)*)\)/g) || [];
      if (parenParts.length > 0) {
        const joined = parenParts
          .map((p) => p.slice(1, -1).replace(/\\([()\\])/g, "$1"))
          .join("")
          .trim();
        if (joined) lines.push(joined);
        continue;
      }
      const hexParts = arr.match(/<([0-9A-Fa-f]+)>/g) || [];
      if (hexParts.length > 0) {
        const joinedHex = hexParts
          .map((h) => Buffer.from(h.slice(1, -1), "hex").toString("latin1"))
          .join("")
          .trim();
        if (joinedHex) lines.push(joinedHex);
      }
    }
  }
  return lines.join("\n").trim();
};

const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const PHONE_RE = /(?<!\d)(?:\+\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4,5}(?!\d)/g;
const GENDER_RE = /^\s*(?:gender|sex)\s*[:\-]\s*.+$/gim;
const DOB_RE = /^\s*(?:dob|date\s+of\s+birth|birth\s*date|age)\s*[:\-]\s*.+$/gim;
const ADDR_RE = /^\s*(?:address|permanent\s+address|current\s+address|location|city)\s*[:\-]\s*.+$/gim;
const DEGREE_RE = /\b(b\.?\s?tech|b\.?\s?e\.?|m\.?\s?tech|m\.?\s?e\.?|b\.?\s?sc|m\.?\s?sc|bca|mca|mba|bachelor|master|diploma)\b/i;

const anonymizeTextLocal = (rawText) => {
  const removed = [];
  let text = String(rawText || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");

  // Heuristic: redact first non-empty line if it looks like a short person name
  const lines = text.split("\n");
  for (let i = 0; i < Math.min(3, lines.length); i += 1) {
    const trimmed = lines[i].trim();
    if (!trimmed) continue;
    const words = trimmed.split(/\s+/);
    if (
      words.length >= 2 &&
      words.length <= 4 &&
      trimmed.length <= 45 &&
      words.every((w) => /^[A-Za-z.']+$/.test(w))
    ) {
      lines[i] = "[NAME_REDACTED]";
      removed.push("name");
      break;
    }
  }
  text = lines.join("\n");

  if (EMAIL_RE.test(text)) {
    text = text.replace(EMAIL_RE, "[EMAIL_REDACTED]");
    removed.push("email");
  }
  if (PHONE_RE.test(text)) {
    text = text.replace(PHONE_RE, "[PHONE_REDACTED]");
    removed.push("phone");
  }
  if (GENDER_RE.test(text)) {
    text = text.replace(GENDER_RE, "[GENDER_REDACTED]");
    removed.push("gender");
  }
  if (DOB_RE.test(text)) {
    text = text.replace(DOB_RE, "[AGE_DOB_REDACTED]");
    removed.push("age_dob");
  }
  if (ADDR_RE.test(text)) {
    text = text.replace(ADDR_RE, "[ADDRESS_REDACTED]");
    removed.push("address");
  }

  return { anonymizedText: text.trim(), removedPiiFields: [...new Set(removed)] };
};

const extractStructuredLocal = (anonymizedText) => {
  const lines = anonymizedText.split("\n").map((l) => l.trim()).filter(Boolean);
  const skills = extractSkillsFromText(anonymizedText);

  const education = [];
  for (const line of lines) {
    if (DEGREE_RE.test(line)) {
      const yr = line.match(/(19|20)\d{2}/g);
      education.push({
        degree: line.match(DEGREE_RE)[0],
        institution: line.slice(0, 120),
        year: yr ? yr.slice(-2).join("-") : "",
        raw_line: line,
      });
    }
  }

  const experience = [];
  let totalYears = 0;
  for (const line of lines) {
    const yrsMatch = line.match(/(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)\b/i);
    if (/\b(intern|engineer|developer|analyst|designer|manager)\b/i.test(line)) {
      const yrs = yrsMatch ? Number(yrsMatch[1]) : 0;
      totalYears += yrs;
      experience.push({
        role: line.slice(0, 80),
        company: "",
        duration: yrsMatch ? yrsMatch[0] : "",
        years: yrs,
        raw_line: line,
      });
    }
  }

  // Extract projects section lines heuristically
  const projects = [];
  const projIdx = lines.findIndex((l) => /^(academic\s+|personal\s+|key\s+)?projects?:?$/i.test(l));
  if (projIdx >= 0) {
    for (let i = projIdx + 1; i < Math.min(lines.length, projIdx + 10); i += 1) {
      const line = lines[i];
      if (/^(education|experience|skills|certifications|achievements):?$/i.test(line)) break;
      if (line.length >= 10 && !line.startsWith("-") && !line.startsWith("•")) {
        const [title, ...rest] = line.split(":");
        projects.push({
          title: title.trim().slice(0, 90),
          description: rest.join(":").trim().slice(0, 300),
          tech_stack: extractSkillsFromText(line),
        });
      }
    }
  }

  return {
    skills,
    education: education.slice(0, 5),
    experience: experience.slice(0, 6),
    total_experience_years: Math.round(Math.min(totalYears, 40) * 100) / 100,
    projects: projects.slice(0, 6),
  };
};

/**
 * Pure-Node fallback for PDF/DOCX parsing when FastAPI microservice is offline or sleeping.
 */
const parseResumeLocalFallback = async (filePath, originalFileName) => {
  const ext = path.extname(originalFileName).toLowerCase();
  const buffer = fs.readFileSync(filePath);
  let rawText = "";
  let fileType = "pdf";

  if (ext === ".pdf") {
    try {
      const pdfParse = require("pdf-parse");
      const parsed = await pdfParse(buffer);
      rawText = parsed.text || "";
    } catch {
      rawText = extractTextFromPdfStreams(buffer);
    }
    fileType = "pdf";
  } else if (ext === ".docx") {
    const mammoth = require("mammoth");
    const result = await mammoth.extractRawText({ buffer });
    rawText = result.value || "";
    fileType = "docx";
  } else {
    throw new Error("Unsupported file type. Only PDF and DOCX are allowed.");
  }

  if (!rawText.trim()) {
    throw new Error("No readable text found in file. Try the OCR photo uploader below.");
  }

  const { anonymizedText, removedPiiFields } = anonymizeTextLocal(rawText);
  const parsedData = extractStructuredLocal(anonymizedText);

  return {
    filename: originalFileName,
    file_type: fileType,
    raw_text: rawText,
    anonymized_text: anonymizedText,
    parsed_data: parsedData,
    removed_pii_fields: removedPiiFields,
    warnings: [
      "Parsed using built-in Node.js fallback (FastAPI AI microservice was unavailable/sleeping).",
    ],
  };
};

module.exports = { parseResumeLocalFallback };

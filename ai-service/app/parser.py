import io
import re
from typing import Tuple

import fitz  # PyMuPDF
from docx import Document


def normalize_text(text: str) -> str:
    """Clean extracted text while keeping line breaks for section detection."""
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    # Replace non-breaking spaces and tabs with normal spaces
    text = text.replace("\u00a0", " ").replace("\t", " ")
    # Collapse repeated spaces inside each line
    lines = [re.sub(r"[ ]{2,}", " ", line).strip() for line in text.split("\n")]
    # Collapse 3+ blank lines down to 1 blank line
    cleaned = "\n".join(lines)
    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned)
    return cleaned.strip()


def parse_pdf(file_bytes: bytes) -> Tuple[str, bool]:
    """
    Extract plain text from a PDF file using PyMuPDF.
    Returns (text, had_images). Images/photos are intentionally ignored for bias reduction.
    """
    text_parts = []
    had_images = False

    with fitz.open(stream=file_bytes, filetype="pdf") as doc:
        for page in doc:
            if page.get_images(full=False):
                had_images = True
            page_text = page.get_text("text")
            if page_text:
                text_parts.append(page_text)

    return normalize_text("\n".join(text_parts)), had_images


def parse_docx(file_bytes: bytes) -> Tuple[str, bool]:
    """
    Extract plain text from a DOCX file (paragraphs + tables) using python-docx.
    Returns (text, had_images). Embedded images/photos are intentionally ignored.
    """
    doc = Document(io.BytesIO(file_bytes))
    text_parts = []

    for para in doc.paragraphs:
        if para.text.strip():
            text_parts.append(para.text.strip())

    # Many resumes use tables for two-column layouts
    for table in doc.tables:
        for row in table.rows:
            row_text = " | ".join(
                cell.text.strip().replace("\n", " ")
                for cell in row.cells
                if cell.text.strip()
            )
            if row_text:
                text_parts.append(row_text)

    # Detect embedded images inside the DOCX package
    had_images = any(
        rel.reltype.endswith("/image") for rel in doc.part.rels.values()
    )

    return normalize_text("\n".join(text_parts)), had_images


def parse_resume(file_bytes: bytes, filename: str) -> Tuple[str, str, bool]:
    """
    Dispatch resume parsing based on file extension.
    Returns (raw_text, file_type, had_images).
    """
    lower_name = filename.lower()
    if lower_name.endswith(".pdf"):
        text, had_images = parse_pdf(file_bytes)
        return text, "pdf", had_images
    if lower_name.endswith(".docx"):
        text, had_images = parse_docx(file_bytes)
        return text, "docx", had_images
    raise ValueError("Unsupported file type. Only PDF and DOCX files are allowed.")

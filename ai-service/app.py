"""
Hugging Face Spaces (Gradio SDK) entrypoint for FairScreen AI.

Serves BOTH:
- Gradio status UI at `/`
- FastAPI NLP endpoints at `/health`, `/parse`, `/match`, and `/docs`
"""
import os

import gradio as gr
import uvicorn

from app.main import app as fastapi_app

with gr.Blocks(title="FairScreen AI — NLP Service") as demo:
    gr.Markdown(
        """
        # FairScreen AI — NLP Microservice
        Bias-mitigated resume parsing, extraction, hybrid matching, and explainability API.

        ### Available API Endpoints
        - `GET /health` — Service & model status
        - `POST /parse` — Upload PDF/DOCX resume for anonymization & structured extraction
        - `POST /match` — Score anonymized resume against a job posting (0–100)
        - `GET /docs` — Interactive Swagger API documentation
        """
    )

# Mount Gradio UI at "/" while keeping FastAPI routes at /health, /parse, /match, /docs
mounted_app = gr.mount_gradio_app(fastapi_app, demo, path="/")

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 7860))
    uvicorn.run(mounted_app, host="0.0.0.0", port=port)

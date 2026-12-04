# Abhilash Kurapati — AI/ML Engineer Portfolio

A zero-dependency, image-free portfolio built to look and behave like an ML engineer's workbench.

## What's inside
- **Live ML lab** (`js/fraud-lab.js`) – a cost-sensitive logistic-regression fraud model that trains in the browser on seeded synthetic data. Live loss curve, ROC/AUC, threshold-driven precision/recall/confusion matrix, SHAP-style attributions and a draggable decision surface.
- **Ask my résumé** (`js/ask-agent.js`) – a tiny agentic-RAG demo (guardrails → intent → TF-IDF retrieval → rerank → confidence gate → cited answer) grounded only in the résumé data.
- **Neural-network hero** (`js/neural.js`), count-up impact metrics, experience timeline with skill→bullet highlighting, interactive MLOps pipeline, searchable skills, command palette (`Ctrl/⌘ + K`).

## Update the content
All résumé content lives in **`js/data.js`** (profile, metrics, experience, skills, education, pipeline). Edit it and every section — including the RAG agent — updates automatically. Replace `Abhilash_Kurapati_AI_ML_Engineer_Resume.pdf` to update the download.

## Run locally
Open `index.html`, or serve the folder: `python3 -m http.server 8000`.
Hosting: static files only — works on GitHub Pages as-is.

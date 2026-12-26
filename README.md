# ◈ TrackSentinel AI

**Real-time race safety and incident intelligence prototype for Formula 1 Race Control.**

Manual incident review and radio coordination in motorsport can take tens of seconds—time in which approaching cars are still at full speed. TrackSentinel AI pairs synthetic car telemetry with local **IBM Granite** classification and **IBM Docling** document retrieval to surface track-flag recommendations and explainable reasoning directly to Race Control.

> *Built for the IBM SkillsBuild AI Builders Challenge — May 2026.*

---

## 🎥 Demo

![TrackSentinel AI Demo — Trigger Incident, 3D Track, Recommendation, and Reasoning](docs/demo.gif)

---

## ✨ Features

* **3D Track View (Three.js):** Real-time visualization of 20 cars and 12 marshal zones around a Monaco-style circuit, with dynamic flag-status coloring and incident markers.
* **Live Telemetry Strip:** Interactive Chart.js graphs for Speed, G-Force, Throttle, and Brake inputs per selected driver.
* **Incident Feed & 🚨 Trigger Incident:** Automatically flags anomalous G-force / speed-drop events, or lets you manually trigger a 67G barrier impact to inspect the full response flow.
* **AI Decision Support & XAI Reasoning:** Recommends a track response (`Local Yellow`, `VSC`, `Safety Car`, or `Red Flag`) with an action-window countdown, confirm/override controls, and a step-by-step reasoning chain.
* **FIA Document Intelligence Search (Simulated):** Built-in keyword search over paraphrased FIA Appendix H articles and historical F1 incidents right in the dashboard.

---

## ⚙️ How It Works

```text
┌──────────────────────────┐        ┌──────────────────────────────────────┐
│  Vite / Three.js Frontend│        │  FastAPI Backend (backend/app.py)    │
│  • Synthetic Telemetry   │ POST   │  • LangChain + Ollama (granite3.2:2b)│
│  • 3D Track & Charts     ├───────>│  • IBM Docling + FAISS Vector Store  │
│  • Offline Demo Fallback │ JSON   │  • Returns severity, action, & XAI   │
└──────────────────────────┘        └──────────────────────────────────────┘
```

1. **Telemetry & Detection (Frontend):** `TelemetryEngine.js` simulates 20 cars on track; `IncidentDetector.js` watches for G-force spikes and sudden speed drops.
2. **Document Indexing (Backend):** On startup, `backend/docling_service.py` uses **IBM Docling** and **FAISS** (`all-MiniLM-L6-v2` embeddings) to parse and index the PDFs in `documents/`.
3. **Classification & Reasoning (Backend):** `backend/langflow_service.py` retrieves relevant context from the Docling/FAISS store and prompts a local **IBM Granite** model (`granite3.2:2b` via Ollama and **LangChain**) to return a severity level, deployment recommendation, historical precedents, and reasoning steps.
4. **Offline Fallback:** If the Python backend is unreachable, the frontend falls back to a lightweight offline response so the UI remains explorable in demo mode.

---

## 💻 Setup & Running Locally

### Prerequisites
* **Node.js** (v18+)
* **Python** (v3.10+)
* **[Ollama](https://ollama.com/)**

### 1. Pull the Local IBM Granite Model
```bash
ollama pull granite3.2:2b
```
Keep Ollama running in the background.

### 2. Start the Python Backend (run from the project root)
> **Important:** Run all backend commands from the **project root** (not inside `backend/`), because `backend/app.py` imports `backend.*` modules and reads `documents/`.

```bash
# Create and activate a virtual environment
python -m venv backend/venv
# Windows:
.\backend\venv\Scripts\activate
# macOS/Linux:
# source backend/venv/bin/activate

# Install Python dependencies
pip install -r backend/requirements.txt

# Generate the synthetic FIA rulebook and historical incident PDFs in documents/
python backend/generate_pdfs.py

# Start the FastAPI server (indexes documents/ with Docling + FAISS on startup)
python -m backend.app
```

### 3. Start the Frontend
In a separate terminal at the **project root**:
```bash
npm install
npm run dev
```
Open `http://localhost:5173` in your browser. (Optional: copy `.env.example` to `.env` if you host the backend on a non-default URL via `VITE_API_URL`.)

---

## ⚠️ Project Status & Limitations

* **Not for real race control:** This is an educational hackathon prototype and must not be used for real-world motorsport safety or officiating.
* **Synthetic data:** All car telemetry, G-force spikes, marshal radio chatter, and generated PDFs are synthetic or paraphrased from public records—no live FIA/F1 telemetry feeds are connected.
* **Target latency vs. benchmarks:** Design goals (such as cutting manual 30–90s human review down toward sub-2s automated alerting) are conceptual targets, not validated race-track benchmarks.
* **Planned / simulated components:**
  * **Langflow:** `backend/langflow_service.py` currently orchestrates the pipeline directly with **LangChain** + Ollama; `backend/langflow_pipeline.json` is an export template for future Langflow UI orchestration.
  * **UI Document Search:** The dashboard's *FIA Document Intelligence* search bar queries an in-memory keyword store (`src/simulation/DocumentStore.js`) for instant UI responsiveness, while **IBM Docling + FAISS** runs on the backend during incident classification.

---

## 📄 License

Licensed under the [MIT License](LICENSE).

---

## 👥 Team

* **Mohammed Ayaan Adil Ahmed** — GitHub: [@git791](https://github.com/git791) · Email: [m.ayaan.a.ahmed@gmail.com](mailto:m.ayaan.a.ahmed@gmail.com)
* **Sufiya Shariff** — GitHub: [@Suf78](https://github.com/Suf78) · Email: [sufiyashariff0786@gmail.com](mailto:sufiyashariff0786@gmail.com)

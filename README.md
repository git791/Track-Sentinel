# TrackSentinel AI

**Real-time race safety and incident intelligence prototype for Formula 1 Race Control.**

When a car crashes at high speed, human review over camera feeds and marshal radio can take tens of seconds. TrackSentinel AI combines simulated car telemetry with local **IBM Granite** classification and **IBM Docling** document retrieval to recommend track flags and explainable reasoning to Race Control.

Built for the IBM SkillsBuild AI Builders Challenge (May 2026).

---

## Demo

![TrackSentinel AI Demo: Trigger Incident, 3D Track, Recommendation, and Reasoning](docs/demo.gif)

---

## Features

* **3D Track View (Three.js):** Displays 20 cars and 12 marshal zones on a Monaco-style circuit with live flag colors and incident markers.
* **Live Telemetry Strip (Chart.js):** Plots Speed, G-Force, Throttle, and Brake inputs for any selected driver.
* **Incident Feed and Trigger Incident Button:** Automatically flags high-G impacts, sudden speed drops, or off-track events, and includes a manual **Trigger Incident** button to simulate a critical barrier crash.
* **AI Decision Support and XAI Reasoning:** Recommends `Local Yellow`, `VSC`, `Safety Car`, or `Red Flag` with an action-window countdown, Confirm/Override buttons, a step-by-step reasoning chain, and retrieved Docling precedents.
* **FIA Document Intelligence Search:** Queries the backend **IBM Docling + FAISS** vector store (`GET /api/documents/query`) over FIA Appendix H rules and historical F1 incidents, with automatic fallback to an in-memory keyword store when offline.

---

## Approach and Why This Approach

### The Problem
Most motorsport AI tools focus on pit strategy or lap-time optimization. TrackSentinel AI focuses on **race safety operations**: helping the Race Director and track marshals spot crashes quickly, apply FIA Appendix H rules consistently, and neutralize the track before a secondary collision happens.

### Why We Built It This Way
* **Local AI over Cloud Trials:** Instead of relying on paid cloud APIs or expiring trials, the backend runs **IBM Granite (`granite3.2:2b`)** locally via **Ollama** and **IBM Docling** locally in Python. Anyone can clone and run it at zero API cost.
* **RAG with Official-Style Rules:** Rather than letting an LLM guess safety rules from memory, **Docling** parses PDFs into chunks stored in **FAISS** so each classification is grounded in FIA Appendix H articles and past F1 incidents.
* **Graceful Offline Fallback:** If the Python backend or Ollama is offline, the frontend falls back to deterministic G-force and speed-drop rules so the 3D dashboard still works in demo mode.

---

## Architecture

```text
+------------------------------+          +----------------------------------------+
|  Vite + Three.js Frontend    |          |  FastAPI Backend (backend/app.py)      |
|  - TelemetryEngine (20 cars) |  POST    |  - LangChain + Ollama (granite3.2:2b)  |
|  - IncidentDetector          +--------->+  - IBM Docling + FAISS Vector Store    |
|  - 3D Track, Charts, XAI UI  |  JSON    |  - HuggingFace all-MiniLM-L6-v2        |
|  - Offline Rule Fallback     |<---------+  - Returns severity, flag, XAI & docs  |
+------------------------------+          +----------------------------------------+
```

### Tech Stack
* **Frontend:** Vanilla JavaScript (ES Modules), Vite 6, Three.js, Chart.js, CSS3
* **Backend:** Python 3.10+, FastAPI, Uvicorn, Pydantic
* **AI and Document Pipeline:** Ollama (`granite3.2:2b`), LangChain (`langchain-community`), IBM Docling, FAISS (`faiss-cpu`), Sentence Transformers (`all-MiniLM-L6-v2`), ReportLab (PDF generation)

---

## Workflow

1. **Telemetry Generation:** `TelemetryEngine.js` updates 20 cars every 100ms along the Monaco speed profile and injects periodic or manual anomalies.
2. **Anomaly Detection:** `IncidentDetector.js` watches rolling speed history and G-force readings. When readings cross crash thresholds, it emits `incident:raw`.
3. **Document Indexing (Startup):** `backend/docling_service.py` converts the PDFs in `documents/` into Markdown with Docling, splits them into 500-character chunks, and stores embeddings in FAISS.
4. **Classification and RAG:** `SeverityClassifier.js` sends the incident JSON to `POST /api/incident/classify`. `backend/langflow_service.py` queries FAISS for the top 3 matching chunks, sends the telemetry and context to `granite3.2:2b`, and returns severity, recommendation, reasoning steps, and `historicalPrecedents`.
5. **Race Director Action:** `DecisionPanel.js` shows the recommendation and countdown timer. Clicking **Confirm AI** updates the 3D track and status bar to the matching flag (`SC`, `VSC`, `RED`, `YELLOW`, or `GREEN`).

---

## Important Code Snippets

### 1. Crash Thresholds (`src/simulation/IncidentDetector.js`)
Normal F1 cornering and braking in the simulation stay within 6G, so thresholds are set above normal driving to avoid false alarms:
```js
const G_THRESHOLD = 7.5;
const SPEED_DROP_THRESHOLD = 160;
const DETECTION_COOLDOWN = 10000;
```

### 2. Docling PDF Indexing (`backend/docling_service.py`)
Converts PDFs into Markdown chunks and builds a local FAISS vector store on backend startup:
```python
converter = DocumentConverter()
result = converter.convert(path)
text = result.document.export_to_markdown()
docs = [Document(page_content=text, metadata={"source": file})]
splits = self.text_splitter.split_documents(docs)
self.vectorstore = FAISS.from_documents(all_splits, self.embeddings)
```

### 3. Granite Classification with Retrieved Context (`backend/langflow_service.py`)
Queries Docling/FAISS for relevant rules and precedents, prompts local Granite, and returns structured JSON:
```python
self.llm = Ollama(model="granite3.2:2b", num_predict=400, temperature=0.2)
context_docs = docling_service.query(query, top_k=3)
llm_response = self.llm.invoke(formatted_prompt)
```

### 4. Flag Deployment on Confirm (`src/components/DecisionPanel.js`)
Normalizes natural-language recommendations from the LLM (such as `"Safety Car"` or `"Red Flag"`) into track status codes:
```js
const key = (this.activeDecision.recommendation || '').toUpperCase().replace(/\s+/g, '_');
const statusMap = {
  VSC: 'VSC', VIRTUAL_SAFETY_CAR: 'VSC',
  SC: 'SC', SAFETY_CAR: 'SC',
  RED: 'RED', RED_FLAG: 'RED',
  YELLOW: 'YELLOW', LOCAL_YELLOW: 'YELLOW',
  MONITOR: 'GREEN',
};
EventBus.emit('status:changed', statusMap[key] || 'YELLOW');
```

---

## Setup and Running Locally

### Prerequisites
* **Node.js** (v18+)
* **Python** (v3.10+)
* **Ollama** ([ollama.com](https://ollama.com/))

### 1. Pull the Local IBM Granite Model
```bash
ollama pull granite3.2:2b
```
Keep Ollama running in the background (`ollama serve`).

### 2. Start the Python Backend (from the project root)
Run all backend commands from the **project root** (not inside `backend/`), because `backend/app.py` imports `backend.*` modules and reads `documents/`.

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

# Start the FastAPI server
python -m backend.app
```

### 3. Start the Frontend
In a second terminal at the **project root**:
```bash
npm install
npm run dev
```
Open `http://localhost:5173`. Optional: copy `.env.example` to `.env` if you run the backend on a different URL (`VITE_API_URL=http://localhost:8000`).

---

## Project Status and Limitations

* **Not for real race control:** This is an educational hackathon prototype and must not be used for real-world motorsport safety or officiating.
* **Synthetic data:** All car telemetry, G-force spikes, marshal radio messages, and generated PDFs are synthetic or paraphrased from public records. No live FIA or F1 feeds are connected.
* **Target figures, not benchmarks:** Any target response times mentioned in project planning (such as reducing 30 to 90 second manual review toward sub-2 second alerting) are design goals, not measured track benchmarks. On CPU-only machines, local `granite3.2:2b` inference can take several seconds per call.
* **LangChain vs. Langflow:** `backend/langflow_service.py` orchestrates the pipeline directly with **LangChain** and Ollama. `backend/langflow_pipeline.json` is an export template for future Langflow UI integration.
* **UI Document Search Offline Fallback:** When the Python backend is running, the dashboard's *FIA Document Intelligence* search queries **IBM Docling + FAISS** directly; when offline, it falls back to `src/simulation/DocumentStore.js`.

---

## Technical Glossary

* **G-Force:** Acceleration or deceleration felt during braking, cornering, or impact, measured in multiples of Earth's gravity (G).
* **VSC (Virtual Safety Car):** A race neutralization procedure where drivers must slow to a set delta time without a physical Safety Car entering the track.
* **Safety Car (SC):** A physical car deployed ahead of the race leader to control the pack speed while marshals clear an incident.
* **Red Flag:** Immediate suspension of a race or session due to severe danger or a blocked track.
* **Marshal Zone:** A numbered track sector monitored by flag and recovery marshals.
* **XAI (Explainable AI):** Presenting the step-by-step reasoning and evidence behind an AI recommendation instead of a black-box answer.
* **RAG (Retrieval-Augmented Generation):** Fetching relevant passages from a document store and passing them into an LLM prompt to ground its response.
* **IBM Docling:** An open-source IBM toolkit that converts PDFs and documents into structured Markdown for AI pipelines.
* **IBM Granite:** IBM's open-weight family of language models (`granite3.2:2b` is a 2-billion-parameter model).
* **FAISS:** Facebook AI Similarity Search, a library for fast vector similarity lookup over text embeddings.
* **Ollama:** A local runtime for downloading and serving open-weight LLMs on your own machine.
* **LangChain / Langflow:** Frameworks for building LLM workflows; this project uses LangChain in Python and keeps a Langflow JSON template for visual flow export.

---

## License

Licensed under the [MIT License](LICENSE).

---

## Team

* **Mohammed Ayaan Adil Ahmed** - GitHub: [@git791](https://github.com/git791) - Email: [m.ayaan.a.ahmed@gmail.com](mailto:m.ayaan.a.ahmed@gmail.com)
* **Sufiya Shariff** - GitHub: [@Suf78](https://github.com/Suf78) - Email: [sufiyashariff0786@gmail.com](mailto:sufiyashariff0786@gmail.com)

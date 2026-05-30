# ◈ TRACKSENTINEL AI
### Real-Time Race Safety & Incident Intelligence System

**Built for the IBM SkillsBuild AI Builders Challenge — May 2026**

---

## 👥 Meet the Team
* **Mohammed Ayaan Adil Ahmed**
  * GitHub: [@git791](https://github.com/git791)
  * Email: [m.ayaan.a.ahmed@gmail.com](mailto:m.ayaan.a.ahmed@gmail.com)
* **Sufiya Shariff**
  * GitHub: [@Suf78](https://github.com/Suf78)
  * Email: [sufiyashariff0786@gmail.com](mailto:sufiyashariff0786@gmail.com)

---

## Guide: What is TrackSentinel?

Imagine you are watching a Formula 1 race. Cars are zooming at **300 km/h (that's super-duper fast!)**. 

Suddenly, a car crashes into a wall. 💥

Right now, humans have to notice the crash on a camera, talk on a radio, think about the safety rules, and decide what flag to wave (like a Safety Car or a Red Flag to stop the race). This human-thinking part takes **30 to 90 seconds**. In a fast car, 30 seconds is a LONG time. Other cars could crash into the broken car before the drivers are warned!

### Enter TrackSentinel:
1. **Sensors Go Beep-Beep:** We put sensors on the cars. If a car hits a wall hard (G-force goes *BOOM*) or stops suddenly, the computer detects it in **half a second**.
2. **AI Listens and Thinks:** Our AI (called **IBM Granite**) reads the sensor numbers and listens to the marshal's radio chatter.
3. **AI Reads the Rulebooks:** Our scanner (called **IBM Docling**) has already read the long, boring FIA official rulebooks and past crash history. It feeds this information to the AI.
4. **Instant Action:** Within **2 seconds**, the AI tells the Race Director: *"Hey Boss! Car 5 crashed hard. Based on Article 2.5.5 of the rulebook and a similar crash in 2020, you should deploy the Safety Car immediately. Here is why..."*
5. **Driver Lives Saved:** The Race Director pushes a button, the drivers are warned instantly, and everyone stays safe. 🏎️🏁

---

## 🧠 Technical Overview & Architecture

Unlike other teams building dashboards for lap-time statistics or pit strategies, **TrackSentinel** targets the untouched, high-stakes domain of **race safety operations**. 

```
                               ┌────────────────────────┐
                               │ Synthetic Sensor Feeds │
                               │   & Radio Transcripts  │
                               └───────────┬────────────┘
                                           │
                                           v
┌─────────────────┐            ┌────────────────────────┐
│ FIA Rule PDFs & │            │   Langflow Pipeline    │
│ Crash Databases │            │      (Orchestrator)    │
└────────┬────────┘            └───────────┬────────────┘
         │                                 │
         │ (Docling Parsing)               │ (Telemetry Ingest)
         v                                 v
┌─────────────────┐            ┌────────────────────────┐
│   FAISS Vector  ├───────────>│    IBM Granite LLM     │
│      Store      │ (Context)  │ (Classification & XAI) │
└─────────────────┘            └───────────┬────────────┘
                                           │
                                           v
                               ┌────────────────────────┐
                               │  Vite Dashboard (UI)   │
                               │   - 3D Track View      │
                               │   - Live Charts & XAI  │
                               └────────────────────────┘
```

---

## 🛠️ IBM Technology Integration

TrackSentinel leverages the complete IBM ecosystem to solve safety-critical challenges:

1. **IBM Granite (`granite3.2:2b`)**:
   * **Incident Classification:** Fuses structured telemetry (G-force, Speed drops) with unstructured marshal radio text.
   * **Explainable AI (XAI):** Generates step-by-step natural language reasoning chains justifying its safety recommendations.
2. **IBM Docling**:
   * Extracts text, layouts, and tables from official FIA sporting codes (Appendix H) and historical F1 incident databases.
   * Turns dense PDF specifications into high-quality Markdown chunks for precise vector embedding.
3. **Langflow**:
   * Orchestrates the multi-modal pipeline (Ingestion ➡️ Rule-based Filter ➡️ Vector Retrieval ➡️ LLM Inference ➡️ UI Output).
   * Provides visual, inspectable, and auditable lineage of the AI decision-making path.

---

## 💻 How to Run the Project

This repository consists of a **FastAPI backend** (Python) and a **Vite/Three.js frontend** (Node.js).

### Prerequisites
* **Node.js** (v18+)
* **Python** (v3.10+)
* **Ollama** installed on your system to run the Granite model locally.

---

### Step 1: Set Up & Run Ollama (IBM Granite)
1. Download and install [Ollama](https://ollama.com/).
2. Pull the IBM Granite model by running this command in your terminal:
   ```bash
   ollama pull granite3.2:2b
   ```
3. Keep Ollama running in the background.

---

### Step 2: Configure the Backend
1. Open a new terminal and navigate to the `backend` folder:
   ```bash
   cd backend
   ```
2. Create and activate a Python virtual environment:
   ```bash
   # Windows
   python -m venv venv
   .\venv\Scripts\activate

   # macOS/Linux
   python3 -m venv venv
   source venv/bin/activate
   ```
3. Install the dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. **Generate the PDF Rulebooks & Datasets:** Run the generation script to create the synthetic FIA rules and historical incident PDFs inside the `documents/` folder:
   ```bash
   python generate_pdfs.py
   ```
5. **Run the FastAPI server:**
   ```bash
   python app.py
   ```
   *Note: On startup, the backend automatically uses **IBM Docling** to convert, chunk, and embed these PDFs into a local FAISS vector database.*

---

### Step 3: Configure the Frontend
1. Open a new terminal in the **root directory** of the project.
2. Install Node packages:
   ```bash
   npm install
   ```
3. Start the Vite development server:
   ```bash
   npm run dev
   ```
4. Open your browser and navigate to the local link displayed (usually `http://localhost:5173`).

---

## 🏁 Key Features of the Dashboard

* **3D Track View:** Real-time visualization of racing cars on track using Three.js.
* **Live Telemetry Strip:** Interactive charts showing Speed, G-Force, Throttle, and Brake.
* **Incident Feed:** Logs all minor, high, or critical incidents.
* **🚨 Trigger Incident Button:** Simulates a critical 67G barrier crash (modeled after Romain Grosjean's 2020 Bahrain crash) to showcase the Granite AI's sub-second classification, explainable reasoning chain, and Safety/Red Flag recommendations.
* **FIA Document Intelligence Search:** Allows stewards to type natural-language queries (e.g., *"Yellow flag rules"*, *"Jules Bianchi crash"*) to retrieve precise regulations and precedents parsed by **IBM Docling**.

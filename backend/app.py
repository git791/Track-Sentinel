import os
os.environ["HF_HUB_DISABLE_SYMLINKS"] = "1"
os.environ["HF_HUB_DISABLE_SYMLINKS_WARNING"] = "1"
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import uvicorn
from backend.docling_service import docling_service
from backend.langflow_service import langflow_orchestrator

app = FastAPI(title="TrackSentinel Backend")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class IncidentPayload(BaseModel):
    carIndex: int = 0
    position: float = 0.0
    type: str = ""
    gForce: float = 0.0
    speed: float = 0.0
    speedDrop: float = 0.0
    signals: list = []
    timestamp: float = 0

@app.on_event("startup")
async def startup_event():
    print("Initializing Docling vector store...")
    # This expects PDFs to be in the 'documents' folder
    docling_service.index_documents(doc_dir="documents")

@app.post("/api/incident/classify")
async def classify_incident(payload: IncidentPayload):
    # Pass through Langflow/Granite Orchestrator
    raw_incident = payload.dict()
    result = langflow_orchestrator.classify_incident(raw_incident)
    return result

@app.get("/api/documents/query")
async def query_documents(q: str = "", top_k: int = 5):
    if not q.strip():
        return {"results": [], "source": "docling-faiss"}
    results = docling_service.query(q.strip(), top_k=top_k)
    return {"results": results, "source": "docling-faiss"}

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)

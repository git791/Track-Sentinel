import time
import uuid
from langchain_community.llms import Ollama
from langchain_core.prompts import PromptTemplate
from backend.docling_service import docling_service

class LangflowOrchestrator:
    def __init__(self):
        # We use Granite model running locally via Ollama
        self.llm = Ollama(model="granite3.2:2b", num_predict=400, temperature=0.2)
        
    def classify_incident(self, raw_incident):
        start_time = time.time()
        
        # 1. Anomaly Detection (Rule-based pre-filter)
        g_force = abs(raw_incident.get("gForce", 0))
        speed_drop = raw_incident.get("speedDrop", 0)
        
        # Basic severity estimation
        severity = "MINOR"
        if g_force >= 40 or speed_drop >= 200:
            severity = "CRITICAL"
        elif g_force >= 15 or speed_drop >= 100:
            severity = "HIGH"
            
        # 2. Document Store Context Retrieval
        query = f"F1 incident severity {severity} gForce {g_force} speed drop {speed_drop} {raw_incident.get('type', '')}"
        context_docs = docling_service.query(query, top_k=3)
        context_text = "\n\n".join([f"Source ({d['source']}): {d['content']}" for d in context_docs])
        
        # 3. Granite Classification & Reasoning
        prompt = PromptTemplate.from_template(
            "You are an F1 Race Control Safety AI. Analyze the following incident telemetry and context to provide a recommendation.\n\n"
            "Incident Telemetry:\n"
            "Car Index: {car_index}\n"
            "Position: {position}\n"
            "G-Force: {g_force}\n"
            "Speed Drop: {speed_drop}\n"
            "Signals: {signals}\n\n"
            "Historical Precedents & Regulations (Context):\n"
            "{context}\n\n"
            "Task:\n"
            "1. Confirm the severity (MINOR, HIGH, or CRITICAL).\n"
            "2. Recommend a deployment (Local Yellow, VSC, Safety Car, or Red Flag).\n"
            "3. Provide a short, explainable reasoning chain.\n"
            "Respond in JSON format with keys: 'severity', 'recommendation', 'reasoning_chain'."
        )
        
        # In a real Langflow setup, this would be an API call to the Langflow endpoint.
        # Here we simulate the pipeline using Langchain and the local Granite model.
        rule_rec = {"CRITICAL": "Safety Car", "HIGH": "VSC", "MINOR": "Local Yellow"}[severity]
        try:
            formatted_prompt = prompt.format(
                car_index=raw_incident.get("carIndex"),
                position=raw_incident.get("position"),
                g_force=g_force,
                speed_drop=speed_drop,
                signals=", ".join(raw_incident.get("signals", [])),
                context=context_text if context_text else "No relevant context found."
            )
            llm_response = self.llm.invoke(formatted_prompt)
        except Exception as e:
            llm_response = f'{{"severity": "{severity}", "recommendation": "{rule_rec}", "reasoning_chain": "Fallback response due to LLM error: {str(e)}" }}'
            
        # Parse output and format to match frontend expectations
        import json
        import re
        
        try:
            parsed_response = json.loads(re.search(r'\{.*\}', llm_response, re.DOTALL).group(0))
        except (AttributeError, json.JSONDecodeError):
            parsed_response = {"reasoning_chain": llm_response}
        parsed_response.setdefault("severity", severity)
        parsed_response.setdefault("recommendation", rule_rec)
            
        final_severity = parsed_response.get("severity", severity).upper()
        reasoning_chain = parsed_response.get("reasoning_chain", "")
        if isinstance(reasoning_chain, list):
            reasoning_chain = " ".join(str(x) for x in reasoning_chain)
        
        # Mock reasoning steps for the frontend UI structure
        reasoning_steps = [
            {"step": 1, "analysis": "Telemetry", "detail": f"G-Force {g_force}G detected."},
            {"step": 2, "analysis": "Vehicle Status", "detail": f"Speed dropped by {speed_drop} km/h."},
            {"step": 3, "analysis": "LLM Reasoning", "detail": reasoning_chain},
            {"step": 4, "analysis": "Precedent", "detail": f"Found {len(context_docs)} relevant context docs."},
            {"step": 5, "analysis": "Recommendation", "detail": f"Deploy {parsed_response.get('recommendation', 'VSC')}"}
        ]
        
        historical_precedents = [
            {
                "source": d.get("source", "Unknown"),
                "excerpt": d.get("content", ""),
                "score": d.get("score"),
            }
            for d in context_docs
        ]

        return {
            "id": f"INC-{uuid.uuid4().hex[:8].upper()}",
            "incidentId": f"INC-{uuid.uuid4().hex[:8].upper()}",
            "timestamp": raw_incident.get("timestamp", time.time() * 1000),
            "classifiedAt": time.time() * 1000,
            "carIndex": raw_incident.get("carIndex", 0),
            "position": raw_incident.get("position", 0.0),
            "severity": final_severity,
            "recommendation": parsed_response.get("recommendation", "VSC"),
            "reasoning": reasoning_steps,
            "historicalPrecedents": historical_precedents,
            "actionWindow": 10,
            "processingTimeMs": round((time.time() - start_time) * 1000, 2),
            "modelId": "granite3.2:2b-langchain"
        }

langflow_orchestrator = LangflowOrchestrator()

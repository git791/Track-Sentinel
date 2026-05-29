from docling.document_converter import DocumentConverter
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_community.vectorstores import FAISS
from langchain_community.embeddings import HuggingFaceEmbeddings
from langchain_core.documents import Document
import os

class DoclingService:
    def __init__(self):
        self.vectorstore = None
        self.embeddings = HuggingFaceEmbeddings(model_name="all-MiniLM-L6-v2")
        self.text_splitter = RecursiveCharacterTextSplitter(
            chunk_size=500,
            chunk_overlap=50
        )
        
    def index_documents(self, doc_dir="documents"):
        if not os.path.exists(doc_dir):
            print(f"Directory {doc_dir} not found.")
            return
            
        converter = DocumentConverter()
        all_splits = []
        
        for file in os.listdir(doc_dir):
            if file.endswith(".pdf"):
                path = os.path.join(doc_dir, file)
                print(f"Converting {path} with Docling...")
                result = converter.convert(path)
                text = result.document.export_to_markdown()
                
                # Split text
                docs = [Document(page_content=text, metadata={"source": file})]
                splits = self.text_splitter.split_documents(docs)
                all_splits.extend(splits)
                
        if all_splits:
            print("Building vector store...")
            self.vectorstore = FAISS.from_documents(all_splits, self.embeddings)
            print("Vector store ready.")
            
    def query(self, query_text, top_k=3):
        if not self.vectorstore:
            return []
            
        results = self.vectorstore.similarity_search_with_score(query_text, k=top_k)
        
        formatted_results = []
        for doc, score in results:
            formatted_results.append({
                "content": doc.page_content,
                "source": doc.metadata.get("source", "Unknown"),
                "score": float(score)
            })
            
        return formatted_results

docling_service = DoclingService()

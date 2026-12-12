#!/bin/bash
# Setup script for the AI service (v2 — Sentence-BERT + spaCy)

echo "Installing Python dependencies..."
pip install -r requirements.txt

echo "Downloading spaCy English model..."
python -m spacy download en_core_web_sm

echo "Pre-downloading Sentence-BERT model (all-MiniLM-L6-v2)..."
python -c "from sentence_transformers import SentenceTransformer; SentenceTransformer('all-MiniLM-L6-v2'); print('Model downloaded.')"

echo ""
echo "Setup complete. Start the service with:"
echo "  uvicorn main:app --reload --port 8000"

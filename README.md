# SentinelOps AI

An AIOps & self-healing Docker monitoring dashboard that detects container failures in real time, diagnoses root causes with **Google Gemini AI**, and executes policy-verified automated remediation.

## Key Features

- **Real-Time Docker Monitoring:** Live container status, CPU %, and memory usage via the Docker SDK.
- **One-Click Container Lifecycle Actions:** Pause, Unpause, Restart, Stop, and inspect live logs directly from the UI.
- **AI Root-Cause Diagnosis:** Structured error categorization, confidence scores, suggested fixes, and copy-pasteable terminal commands powered by Gemini AI (with deterministic heuristic fallback).
- **Automated Self-Healing & Circuit Breaker:** Dynamic per-container auto-heal policies with configurable cooldowns and max restarts per hour.
- **Predictive Anomaly Alerts:** Pre-failure warning banner when container CPU or RAM exceeds safe thresholds.
- **Live Log Inspector & Post-Mortem Export:** Analyze container logs on demand with AI and export Markdown incident post-mortem reports in one click.
- **Incident Search & Filtering:** Filter incident history by container, category, severity, and status.
- **WebSocket Live Stream:** Real-time dashboard updates with automatic reconnection.

## Tech Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Recharts, Lucide Icons
- **Backend:** FastAPI, Uvicorn, SQLite, Docker SDK for Python, WebSockets
- **AI:** Google Gemini API (`google-genai`)
- **Containerization:** Docker & Docker Compose

## Quick Start (Docker Compose)

1. Clone the repository:
   ```bash
   git clone [https://github.com/PasinduSehan/sentinelops-ai.git](https://github.com/PasinduSehan/sentinelops-ai.git)
   cd sentinelops-ai
   ```
2. Create `backend/.env`:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   ```
3. Build and run all services:
   ```bash
   docker compose up --build
   ```
4. Open the dashboard:
   - **Dashboard UI:** `http://localhost:5173`
   - **Backend API Docs:** `http://127.0.0.1:8000/docs`

## Local Development

### Backend
```bash
cd backend
python -m uvicorn app.main:app --reload --port 8000
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

## License

MIT
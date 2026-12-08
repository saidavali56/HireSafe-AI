# HireSafe AI

HireSafe AI is an AI-assisted hiring application with a React and Vite frontend and a FastAPI backend. It integrates with Google Gemini and uses PostgreSQL.

## Project structure

- `frontend/` — React and Vite application
- `backend/` — FastAPI application and Python dependencies

## Local configuration

Keep API keys, database credentials, and other secrets in local environment configuration or deployment environment variables. Do not commit credentials.

## Deployment

The frontend and backend can be deployed as separate services. Configure the required Gemini and PostgreSQL settings through the deployment platform's environment variables.

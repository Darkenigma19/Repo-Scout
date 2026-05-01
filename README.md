# Repo Scout

## Project overview

Repo Scout is a small API-driven app that helps you explore GitHub repositories by topic, language, and momentum. The React + TypeScript frontend talks to a Go backend that proxies the GitHub Search API and returns curated results with loading and error states handled in the UI.

## Tech stack

- React + TypeScript (Vite)
- Go (net/http)
- GitHub REST API

## How to run the project

### 1) Start the Go API

```bash
cd backend
go run .
```

The API runs at http://localhost:8080 by default.

### 2) Start the React frontend

```bash
cd frontend
npm install
npm run dev
```

The UI runs at http://localhost:5173 and proxies `/api` requests to the Go server.

## Environment variables

Optional (see [backend/.env.example](backend/.env.example)):

- `GITHUB_TOKEN` - increases GitHub API rate limits.
- `PORT` - overrides the API port (default is 8080).

## API endpoints

- `GET /api/health`
- `GET /api/search/repositories?q=design%20system&language=TypeScript&sort=stars&order=desc`

## Notes

- GitHub rate limits apply. Add a token if you plan to make many requests.

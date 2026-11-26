# NextHire AI - Placement Tracker with AI Interview Assistant

Full-stack MERN application (React 19 + Vite + Tailwind, Node/Express, MongoDB) with a local AI model (Ollama),
Socket.io and WebRTC. Built to match the project synopsis.

## How the platform works (3 roles)
**Student** completes a profile, browses jobs posted by companies (with a skill-match %), applies in one click (the job lands on the Kanban
tracker and updates as the recruiter responds), practises with AI mock interviews, and books paid 1:1 interviews with rated experts.

**Recruiter** first creates a *company profile*, then posts jobs under it. Jobs appear instantly on every student's Jobs Board.
Recruiters open each applicant's profile, and changing a status (Shortlisted, Interview, Offered, Rejected) moves the student's tracker card and sends a notification.

**Interviewer** fills in a profile (headline, qualification, expertise) and sets a charge per 30 minutes, then adds availability slots.
Students browse interviewers (rating, experience, price), pick a slot and pay (demo checkout; Razorpay-ready). The interviewer joins a
WebRTC video call, submits structured feedback, and earns 90% (platform fee 10%). Students then rate the interviewer, which updates the public rating.
Cancelling a session refunds the student and frees or removes the slot.

Also included: persistent notification bell with live updates, saved jobs, company directory, getting-started checklists per role,
profile pages, earnings dashboard and recruiter analytics.

## Features
- JWT auth with 3 roles (User, Interviewer, Admin), bcrypt (12 rounds), token blacklist on logout
- Kanban placement tracker (Applied > OA > Interview > Offer > Rejected) with drag-and-drop (@dnd-kit)
- State-graph validation of status transitions on the server
- Search, filter by status/date, sort, CSV export (PapaParse) and PDF export (jsPDF)
- Dashboard analytics with Recharts: status pie, funnel, 6-month trend, success rate
- Smart reminders sorted by due date, optionally linked to an application
- AI Interview Strategy: job description + resume PDF (pdf-parse) -> local LLM (Ollama) -> Zod-validated report
  (match score, skill gaps, technical/behavioural questions, 7-day plan)
- AI Mock Interview with voice (Web Speech API) and text
- ATS resume generator (AI-generated HTML -> Puppeteer PDF)
- Expert marketplace: slots, demo payments, WebRTC video call, feedback, ratings and reviews

## Structure
```
nexthire-ai/
├── backend/   config, models (6 collections), middleware, controllers, routes, services (AI, PDF), utils
│   ├── server.js   Express + Socket.io
│   └── seed.js     demo data
└── frontend/  src/pages, src/components, src/context, vite.config.js (proxies /api and /socket.io)
```

## Run (two terminals)
Requires Node.js 18+ and MongoDB (local, or a free MongoDB Atlas URL).

**1. Backend**
```
cd backend
npm install
npm run seed      # optional demo data
npm start         # http://localhost:5001
```
Edit `backend/.env`: set `MONGO_URI`, a long random `JWT_SECRET`, and (optionally) `OLLAMA_URL` / `OLLAMA_MODEL`.
The AI features run locally through Ollama, so no API key is needed: install it from https://ollama.com, run `ollama pull qwen2.5:3b`, and keep the Ollama app running.

**2. Frontend**
```
cd frontend
npm install
npm run dev       # http://localhost:5173
```

Demo logins (after `npm run seed`, password `demo1234` for all): `demo@nexthire.ai` (student),
`recruiter@nexthire.ai` (Nexa Labs) and `recruiter2@nexthire.ai` (CloudKart), `interviewer@nexthire.ai` (Rohit), `interviewer2@nexthire.ai` (Neha), `interviewer3@nexthire.ai` (Amit).

## Testing the video call
Log in as the student in a normal window and as the interviewer in an incognito window.
The seed already books the demo student with Rohit for tomorrow: both open the session and click "Join call". The interviewer then clicks "Complete & give feedback".

## Limitations (from the synopsis)
No TURN server (calls may fail behind strict NATs), voice works best in Chrome, Admin role has no dedicated features yet,
AI output quality depends on the local model and needs Ollama to be running.

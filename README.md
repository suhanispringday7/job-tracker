# Applog – Internship & Job Tracker

A multi-user full-stack app to track job and internship applications, their status and interview notes.

**Live URL:** https://YOUR-PROJECT.vercel.app
**Demo login:** demo@example.com / Demo1234!

## Features
- Register, login, logout, protected `/api/auth/me`; bcrypt-hashed passwords; JWT in an httpOnly cookie
- Full CRUD on applications; add/delete notes on each application
- Search (company/role), filter by status, sort, and pagination
- Server-side authorisation (every query is scoped to the logged-in user) and zod validation with field errors shown in the UI
- Centralised error handler with correct status codes and no stack traces
- Responsive down to 360px with loading, empty and error states

## Tech stack
React (Vite) · Node.js + Express · PostgreSQL + Prisma · JWT · bcryptjs · zod

## Data model
`User 1—n Application 1—n Note` (migration committed in `server/prisma/migrations`).

## Local setup
```bash
# 1. Database: create an empty Postgres DB called jobtracker
# 2. Server
cd server
cp .env.example .env        # edit DATABASE_URL and JWT_SECRET
npm install
npx prisma migrate deploy
npm run seed                # creates the demo account
npm run dev                 # http://localhost:4000
# 3. Client (new terminal)
cd client
npm install
npm run dev                 # http://localhost:5173 (proxies /api to :4000)
```

## Environment variables (`server/.env.example`)
`DATABASE_URL`, `JWT_SECRET`, `CLIENT_ORIGIN`, `NODE_ENV`, `PORT`

## Deployment
Database + API on Render, frontend on Vercel. See `DEPLOY.md`.

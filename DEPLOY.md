# Deploy guide

## 1. Push to GitHub
```bash
cd job-tracker
git init
git add .
git commit -m "Initial commit: Applog job tracker"
git branch -M main
# create an EMPTY public repo on github.com (no README), then:
git remote add origin https://github.com/YOUR-USERNAME/job-tracker.git
git push -u origin main
```
Check `.env` is NOT in the repo (it is in `.gitignore`; only `.env.example` is committed).

## 2. Database (Render)
Render → New → PostgreSQL → Free. Copy the **Internal Database URL** (and the External one for step 5).

## 3. API (Render Web Service)
New → Web Service → connect your GitHub repo.
- Root Directory: `server`
- Build Command: `npm install && npx prisma generate`
- Start Command: `npx prisma migrate deploy && npm start`
- Environment variables:
  - `DATABASE_URL` = Internal Database URL
  - `JWT_SECRET` = long random string (e.g. run `openssl rand -hex 32`)
  - `NODE_ENV` = `production`
  - `CLIENT_ORIGIN` = your Vercel URL (add after step 4)

Note the service URL, e.g. `https://applog-api.onrender.com`. Test `/api/health`.

## 4. Frontend (Vercel)
- Edit `client/vercel.json`: replace `YOUR-RENDER-APP.onrender.com` with your Render host, commit and push.
- Vercel → Add New Project → import the repo → Root Directory `client` → Framework: Vite → Deploy.
- Copy the Vercel URL into Render's `CLIENT_ORIGIN`, then redeploy the API.
The rewrite makes `/api` same-origin, so the httpOnly cookie works without cross-site issues.

## 5. Seed the demo account (once)
From your computer: `cd server && DATABASE_URL="<External Database URL>" npm run seed`

## 6. Submit
- Deployed URL: your Vercel URL
- GitHub URL: your repo URL
- ZIP: zip the project without `node_modules`
- Demo: demo@example.com / Demo1234!

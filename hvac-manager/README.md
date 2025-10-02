# HVAC Manager — Single-project (Render-ready)

This is a minimal full-stack HVAC & Accounting app scaffold:
- Express backend (server/)
- React frontend (client/)
- SQLite by default, Postgres optional (set DATABASE_URL)
- Render-ready: builds client in `postinstall` and serves `client/build` from server

## Quick start (local)
1. Install dependencies:
   ```
   npm install
   ```
2. Build client (if `postinstall` didn't run):
   ```
   cd client
   npm install
   npm run build
   cd ..
   ```
3. Run server:
   ```
   node server/index.js
   ```
4. Open `http://localhost:4000` (server serves client build)

## Environment variables
Create a `.env` file in project root with:
```
JWT_SECRET=your_jwt_secret
EMAIL_USER=your_email@example.com
EMAIL_PASS=your_email_password_or_app_password
ACCOUNTANT_EMAIL=accountant@example.com
DATABASE_URL=postgres://user:pass@host:port/dbname   # optional
SMTP_HOST=               # optional
SMTP_PORT=               # optional
APP_URL=https://yourdomain.com   # optional
```

## Deploy to Render
- Push to GitHub
- Create a Web Service on Render, point to repo
- Build command: `npm install`
- Start command: `npm start`
- Add environment variables in Render dashboard.


# Showcase Portal – Backend Setup Guide
## Real Email OTP Verification System

---

## STEP 1 – Install Node.js

Download and install Node.js from: https://nodejs.org
Choose the **LTS** version (recommended).

After installing, open a terminal and verify:
```
node --version
npm --version
```

---

## STEP 2 – Install Dependencies

Open a terminal inside the `Showcase portal` folder and run:
```
npm install
```

This installs: express, nodemailer, bcryptjs, cors, dotenv, express-rate-limit, uuid

---

## STEP 3 – Create Your .env File

Copy the example file:
```
copy .env.example .env
```

Open `.env` and fill in your SMTP credentials.

### Option A – Gmail (Easiest for testing)

1. Go to your Google Account → Security
2. Enable **2-Step Verification** (required)
3. Go to **App Passwords** (search "App Passwords" in Google Account)
4. Select app: **Mail** → Select device: **Other** → type "Showcase Portal"
5. Copy the 16-character password generated

Then in `.env`:
```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=youremail@gmail.com
SMTP_PASS=xxxx xxxx xxxx xxxx   ← your 16-char App Password
EMAIL_FROM_ADDRESS=youremail@gmail.com
```

### Option B – Outlook / Hotmail
```
SMTP_HOST=smtp-mail.outlook.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=youremail@outlook.com
SMTP_PASS=your_password
EMAIL_FROM_ADDRESS=youremail@outlook.com
```

---

## STEP 4 – Start the Backend Server

```
npm start
```

You should see:
```
✅ SMTP connection verified – ready to send emails.
🚀 Showcase Portal Backend running
   URL  : http://localhost:3000
```

If you see ❌ SMTP connection failed — double-check your .env credentials.

---

## STEP 5 – Open the Frontend

Open `auth.html` using **VS Code Live Server** (right-click → Open with Live Server).

The frontend connects to `http://localhost:3000` automatically.

---

## HOW IT WORKS

```
User fills form → clicks Next
        ↓
Frontend sends POST /api/auth/send-otp
        ↓
Backend generates secure random OTP (crypto.randomBytes)
        ↓
Backend hashes OTP with bcrypt (never stored in plain text)
        ↓
Backend sends OTP email via Nodemailer/SMTP
        ↓
Backend returns sessionId (NOT the OTP)
        ↓
Frontend shows OTP input screen
        ↓
User enters OTP → clicks Verify
        ↓
Frontend sends POST /api/auth/verify-otp { sessionId, otp }
        ↓
Backend compares OTP against stored hash
        ↓
If match → returns verificationToken → redirect to dashboard
If wrong → returns error message (max 5 attempts)
If expired → returns expiry error
```

---

## SECURITY FEATURES

| Feature | Implementation |
|---|---|
| OTP never in frontend | Only sessionId returned to browser |
| OTP hashed server-side | bcrypt with cost factor 10 |
| OTP expiry | 5 minutes (configurable in .env) |
| Max wrong attempts | 5 per session, then session deleted |
| Resend limit | 3 resends per email per window |
| Rate limiting | 5 send requests / 15 min per IP |
| Credentials in env | Never hardcoded in any JS/HTML file |
| One-time use | Session deleted immediately after success |

---

## FILE STRUCTURE

```
Showcase portal/
├── index.html          ← Portal home page
├── auth.html           ← Authentication page
├── auth.css            ← Auth page styles
├── auth.js             ← Frontend auth logic (real API calls)
├── style.css           ← Portal styles
├── script.js           ← Portal scripts
├── server.js           ← Backend (Node.js + Express)
├── package.json        ← Dependencies
├── .env                ← Your credentials (NEVER commit this)
├── .env.example        ← Template (safe to commit)
└── .gitignore          ← Excludes .env and node_modules
```

---

## PRODUCTION CHECKLIST

- [ ] Use HTTPS (SSL certificate)
- [ ] Set NODE_ENV=production in .env
- [ ] Update FRONTEND_ORIGIN to your real domain
- [ ] Replace in-memory OTP store with Redis
- [ ] Add a real database for user accounts
- [ ] Replace verificationToken with signed JWT
- [ ] Deploy backend to a server (Railway, Render, VPS)

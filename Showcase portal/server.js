/* =============================================
   server.js – Showcase Portal Backend
   Real Email OTP Verification System
   CSE Department – Arunachala College
   ============================================= */

'use strict';

require('dotenv').config();

const express     = require('express');
const cors        = require('cors');
const bcrypt      = require('bcryptjs');
const nodemailer  = require('nodemailer');
const crypto      = require('crypto');
const rateLimit   = require('express-rate-limit');

const app  = express();
const PORT = process.env.PORT || 3000;

/* =============================================
   MIDDLEWARE
   ============================================= */
app.use(express.json());

// Allow requests only from the frontend origin
app.use(cors({
  origin: process.env.FRONTEND_ORIGIN || 'http://127.0.0.1:5500',
  methods: ['GET', 'POST'],
  allowedHeaders: ['Content-Type'],
}));

/* =============================================
   IN-MEMORY OTP STORE
   Structure: { [sessionId]: { hashedOtp, expiresAt, email, role, resendCount, attempts } }

   NOTE: For production, replace with Redis or a database
   so OTPs survive server restarts and work across instances.
   ============================================= */
const otpStore = new Map();

/* =============================================
   RATE LIMITERS
   ============================================= */

// Max 5 OTP send requests per IP per 15 minutes
const sendOtpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { success: false, message: 'Too many OTP requests. Please wait 15 minutes and try again.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Max 10 verify attempts per IP per 15 minutes
const verifyOtpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { success: false, message: 'Too many verification attempts. Please wait and try again.' },
  standardHeaders: true,
  legacyHeaders: false,
});

/* =============================================
   NODEMAILER TRANSPORTER
   ============================================= */
const transporter = nodemailer.createTransport({
  host:   process.env.SMTP_HOST,
  port:   parseInt(process.env.SMTP_PORT, 10),
  secure: process.env.SMTP_SECURE === 'true',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
  // Timeout settings
  connectionTimeout: 10000,
  greetingTimeout:   5000,
});

// Verify SMTP connection on startup
transporter.verify((err) => {
  if (err) {
    console.error('❌ SMTP connection failed:', err.message);
    console.error('   Check your .env SMTP_* settings.');
  } else {
    console.log('✅ SMTP connection verified – ready to send emails.');
  }
});

/* =============================================
   OTP HELPERS
   ============================================= */

// Generate a cryptographically secure numeric OTP
function generateOTP(length = 6) {
  const digits = '0123456789';
  let otp = '';
  const bytes = crypto.randomBytes(length);
  for (let i = 0; i < length; i++) {
    otp += digits[bytes[i] % 10];
  }
  return otp;
}

// Hash OTP with bcrypt (cost factor 10)
async function hashOTP(otp) {
  return bcrypt.hash(otp, 10);
}

// Compare plain OTP against stored hash
async function verifyOTPHash(otp, hash) {
  return bcrypt.compare(otp, hash);
}

// Clean up expired OTP entries (runs every 10 minutes)
setInterval(() => {
  const now = Date.now();
  for (const [id, data] of otpStore.entries()) {
    if (data.expiresAt < now) otpStore.delete(id);
  }
}, 10 * 60 * 1000);

/* =============================================
   EMAIL TEMPLATE
   ============================================= */
function buildEmailHTML(otp, role, firstName, expiryMinutes) {
  const roleLabels = {
    student:    'Student',
    faculty:    'Faculty',
    enterprise: 'Enterprise',
  };
  const roleLabel = roleLabels[role] || 'User';
  const roleColors = {
    student:    '#2563EB',
    faculty:    '#0891b2',
    enterprise: '#059669',
  };
  const accentColor = roleColors[role] || '#2563EB';

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1.0"/>
  <title>OTP Verification – Showcase Portal</title>
</head>
<body style="margin:0;padding:0;background:#0B1F3A;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0B1F3A;padding:40px 20px;">
    <tr>
      <td align="center">
        <table width="560" cellpadding="0" cellspacing="0"
          style="background:#0f2847;border-radius:16px;overflow:hidden;
                 border:1px solid rgba(255,255,255,0.1);
                 box-shadow:0 24px 64px rgba(0,0,0,0.5);">

          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,${accentColor},#7C3AED);
                        padding:32px 40px;text-align:center;">
              <p style="margin:0 0 6px;font-size:11px;font-weight:700;
                         letter-spacing:0.12em;color:rgba(255,255,255,0.75);
                         text-transform:uppercase;">
                Arunachala College of Engineering for Women
              </p>
              <h1 style="margin:0;font-size:22px;font-weight:800;color:#ffffff;
                          letter-spacing:0.04em;">
                🎓 Showcase Portal
              </h1>
              <p style="margin:6px 0 0;font-size:12px;color:rgba(255,255,255,0.7);
                         font-style:italic;">
                "Achievements beyond Expectations"
              </p>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:36px 40px;">
              <p style="margin:0 0 8px;font-size:15px;color:#94a3b8;">
                Hello, <strong style="color:#e0f2fe;">${firstName}</strong>
              </p>
              <p style="margin:0 0 24px;font-size:14px;color:#94a3b8;line-height:1.6;">
                You requested email verification for your
                <strong style="color:#e0f2fe;">${roleLabel}</strong> account
                on the CSE Department Showcase Portal.
                Use the OTP below to complete your verification.
              </p>

              <!-- OTP Box -->
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="center" style="padding:8px 0 28px;">
                    <div style="display:inline-block;background:rgba(37,99,235,0.15);
                                border:2px solid ${accentColor};
                                border-radius:14px;padding:20px 48px;">
                      <p style="margin:0 0 6px;font-size:11px;font-weight:700;
                                 letter-spacing:0.12em;color:#94a3b8;text-transform:uppercase;">
                        Your One-Time Password
                      </p>
                      <p style="margin:0;font-size:38px;font-weight:800;
                                 letter-spacing:0.25em;color:#e0f2fe;
                                 font-family:'Courier New',monospace;">
                        ${otp}
                      </p>
                    </div>
                  </td>
                </tr>
              </table>

              <!-- Expiry notice -->
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="background:rgba(248,113,113,0.1);
                              border:1px solid rgba(248,113,113,0.25);
                              border-radius:10px;padding:12px 16px;margin-bottom:24px;">
                    <p style="margin:0;font-size:13px;color:#fca5a5;">
                      ⏱ This OTP is valid for <strong>${expiryMinutes} minutes</strong> only.
                      Do not share it with anyone.
                    </p>
                  </td>
                </tr>
              </table>

              <p style="margin:20px 0 0;font-size:13px;color:#64748b;line-height:1.6;">
                If you did not request this OTP, please ignore this email.
                Your account will remain secure.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:rgba(0,0,0,0.2);padding:20px 40px;
                        border-top:1px solid rgba(255,255,255,0.06);text-align:center;">
              <p style="margin:0;font-size:11px;color:#475569;">
                © 2025 Arunachala College of Engineering for Women –
                Department of Computer Science &amp; Engineering
              </p>
              <p style="margin:6px 0 0;font-size:11px;color:#334155;">
                This is an automated message. Please do not reply.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/* =============================================
   VALIDATION HELPERS
   ============================================= */
function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email).toLowerCase().trim());
}

function isValidRole(role) {
  return ['student', 'faculty', 'enterprise'].includes(role);
}

function sanitize(str) {
  return String(str || '').trim().slice(0, 200);
}

/* =============================================
   ROUTE: POST /api/auth/send-otp
   Body: { role, email, firstName, lastName, ...roleFields }
   ============================================= */
app.post('/api/auth/send-otp', sendOtpLimiter, async (req, res) => {
  try {
    const { role, email, firstName } = req.body;

    // ── Input validation ──
    if (!isValidRole(role)) {
      return res.status(400).json({ success: false, message: 'Invalid role specified.' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ success: false, message: 'Please provide a valid email address.' });
    }
    if (!firstName || sanitize(firstName).length < 1) {
      return res.status(400).json({ success: false, message: 'First name is required.' });
    }

    const cleanEmail     = email.toLowerCase().trim();
    const cleanFirstName = sanitize(firstName);
    const expiryMinutes  = parseInt(process.env.OTP_EXPIRY_MINUTES, 10) || 5;
    const maxResend      = parseInt(process.env.OTP_MAX_RESEND_ATTEMPTS, 10) || 3;

    // ── Check resend limit for this email ──
    // Find existing session for this email
    let existingSession = null;
    for (const [id, data] of otpStore.entries()) {
      if (data.email === cleanEmail && data.role === role) {
        existingSession = { id, data };
        break;
      }
    }

    if (existingSession && existingSession.data.resendCount >= maxResend) {
      const waitMs = existingSession.data.expiresAt - Date.now();
      if (waitMs > 0) {
        const waitMin = Math.ceil(waitMs / 60000);
        return res.status(429).json({
          success: false,
          message: `Maximum resend attempts reached. Please wait ${waitMin} minute(s) before trying again.`,
        });
      }
    }

    // ── Generate OTP ──
    const otpLength = parseInt(process.env.OTP_LENGTH, 10) || 6;
    const plainOTP  = generateOTP(otpLength);
    const hashedOTP = await hashOTP(plainOTP);

    // ── Store hashed OTP (delete old session for same email first) ──
    if (existingSession) otpStore.delete(existingSession.id);

    const sessionId = crypto.randomUUID();
    otpStore.set(sessionId, {
      hashedOtp:   hashedOTP,
      email:       cleanEmail,
      role:        role,
      firstName:   cleanFirstName,
      expiresAt:   Date.now() + expiryMinutes * 60 * 1000,
      resendCount: existingSession ? existingSession.data.resendCount + 1 : 0,
      attempts:    0,
    });

    // ── Send email ──
    await transporter.sendMail({
      from:    `"${process.env.EMAIL_FROM_NAME}" <${process.env.EMAIL_FROM_ADDRESS}>`,
      to:      cleanEmail,
      subject: `${plainOTP} is your Showcase Portal OTP`,
      html:    buildEmailHTML(plainOTP, role, cleanFirstName, expiryMinutes),
      text:    `Your Showcase Portal OTP is: ${plainOTP}\nValid for ${expiryMinutes} minutes.\nDo not share this with anyone.`,
    });

    // ── Respond – NEVER include OTP in response ──
    return res.status(200).json({
      success:   true,
      sessionId: sessionId,
      message:   'OTP has been sent to your registered email address.',
      expiresIn: expiryMinutes * 60, // seconds, for frontend countdown
    });

  } catch (err) {
    console.error('send-otp error:', err.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to send OTP. Please check your email address and try again.',
    });
  }
});

/* =============================================
   ROUTE: POST /api/auth/verify-otp
   Body: { sessionId, otp }
   ============================================= */
app.post('/api/auth/verify-otp', verifyOtpLimiter, async (req, res) => {
  try {
    const { sessionId, otp } = req.body;

    if (!sessionId || !otp) {
      return res.status(400).json({ success: false, message: 'Session ID and OTP are required.' });
    }

    // ── Look up session ──
    const session = otpStore.get(sessionId);
    if (!session) {
      return res.status(400).json({
        success: false,
        message: 'OTP session not found or already used. Please request a new OTP.',
      });
    }

    // ── Check expiry ──
    if (Date.now() > session.expiresAt) {
      otpStore.delete(sessionId);
      return res.status(400).json({
        success: false,
        message: 'OTP has expired. Please request a new one.',
      });
    }

    // ── Limit wrong attempts (max 5 per session) ──
    if (session.attempts >= 5) {
      otpStore.delete(sessionId);
      return res.status(429).json({
        success: false,
        message: 'Too many incorrect attempts. Please request a new OTP.',
      });
    }

    // ── Verify OTP hash ──
    const isMatch = await verifyOTPHash(String(otp).trim(), session.hashedOtp);

    if (!isMatch) {
      session.attempts += 1;
      const remaining = 5 - session.attempts;
      return res.status(400).json({
        success: false,
        message: `Incorrect OTP. ${remaining} attempt(s) remaining.`,
      });
    }

    // ── OTP correct – delete session immediately (one-time use) ──
    otpStore.delete(sessionId);

    // ── Issue a simple verification token ──
    // In production: issue a signed JWT here
    const verificationToken = crypto.randomBytes(32).toString('hex');

    return res.status(200).json({
      success:           true,
      message:           'Email verified successfully. Welcome to Showcase Portal!',
      verificationToken: verificationToken,
      role:              session.role,
      email:             session.email,
    });

  } catch (err) {
    console.error('verify-otp error:', err.message);
    return res.status(500).json({
      success: false,
      message: 'Verification failed. Please try again.',
    });
  }
});

/* =============================================
   ROUTE: POST /api/auth/resend-otp
   Body: { sessionId }
   Delegates to send-otp with stored session data
   ============================================= */
app.post('/api/auth/resend-otp', sendOtpLimiter, async (req, res) => {
  try {
    const { sessionId } = req.body;

    if (!sessionId) {
      return res.status(400).json({ success: false, message: 'Session ID is required.' });
    }

    const session = otpStore.get(sessionId);
    if (!session) {
      return res.status(400).json({
        success: false,
        message: 'Session expired. Please go back and fill in your details again.',
      });
    }

    const maxResend = parseInt(process.env.OTP_MAX_RESEND_ATTEMPTS, 10) || 3;
    if (session.resendCount >= maxResend) {
      return res.status(429).json({
        success: false,
        message: `Maximum resend limit (${maxResend}) reached. Please wait for the current OTP to expire.`,
      });
    }

    const expiryMinutes = parseInt(process.env.OTP_EXPIRY_MINUTES, 10) || 5;
    const otpLength     = parseInt(process.env.OTP_LENGTH, 10) || 6;
    const plainOTP      = generateOTP(otpLength);
    const hashedOTP     = await hashOTP(plainOTP);

    // Update session with new OTP
    session.hashedOtp   = hashedOTP;
    session.expiresAt   = Date.now() + expiryMinutes * 60 * 1000;
    session.resendCount += 1;
    session.attempts    = 0;

    await transporter.sendMail({
      from:    `"${process.env.EMAIL_FROM_NAME}" <${process.env.EMAIL_FROM_ADDRESS}>`,
      to:      session.email,
      subject: `${plainOTP} is your new Showcase Portal OTP`,
      html:    buildEmailHTML(plainOTP, session.role, session.firstName, expiryMinutes),
      text:    `Your new Showcase Portal OTP is: ${plainOTP}\nValid for ${expiryMinutes} minutes.\nDo not share this with anyone.`,
    });

    return res.status(200).json({
      success:   true,
      message:   'A new OTP has been sent to your registered email address.',
      expiresIn: expiryMinutes * 60,
      resendCount: session.resendCount,
      resendRemaining: maxResend - session.resendCount,
    });

  } catch (err) {
    console.error('resend-otp error:', err.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to resend OTP. Please try again.',
    });
  }
});

/* =============================================
   ROUTE: GET /api/health
   Simple health check
   ============================================= */
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'Showcase Portal Backend', timestamp: new Date().toISOString() });
});

/* =============================================
   START SERVER
   ============================================= */
app.listen(PORT, () => {
  console.log('');
  console.log('🚀 Showcase Portal Backend running');
  console.log(`   URL  : http://localhost:${PORT}`);
  console.log(`   Env  : ${process.env.NODE_ENV || 'development'}`);
  console.log(`   SMTP : ${process.env.SMTP_HOST}:${process.env.SMTP_PORT}`);
  console.log('');
});

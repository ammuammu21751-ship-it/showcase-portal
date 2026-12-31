/* =============================================
   AUTH PAGE – auth.js
   Showcase Portal | CSE Department
   Real backend OTP verification
   ============================================= */

/* =============================================
   BACKEND URL + DEMO MODE
   Set DEMO_MODE = true  → works without backend (no real email)
   Set DEMO_MODE = false → requires Node.js backend running
   ============================================= */
const API_BASE   = 'http://localhost:8000';  // FastAPI backend
const DEMO_MODE  = true;   // ← change to false when backend is running

/* Demo OTP store (only used when DEMO_MODE = true) */
const _demoStore = {};

async function _demoSendOTP(data) {
  const otp = String(Math.floor(100000 + Math.random() * 900000));
  const sid  = 'demo-' + Date.now();
  _demoStore[sid] = { otp, expires: Date.now() + 300000, attempts: 0 };
  const dest = data.email || ('+91 ' + data.mobile);
  setTimeout(() => {
    alert('DEMO MODE – OTP Verification\n\nOTP sent to: ' + dest + '\n\nYour demo OTP is: ' + otp + '\n\n(Set DEMO_MODE = false for real email delivery.)');
  }, 400);
  return { success: true, sessionId: sid, expiresIn: 300,
           message: 'OTP has been sent to your registered email address.' };
}

async function _demoVerifyOTP(sessionId, otp) {
  const s = _demoStore[sessionId];
  if (!s)                      return { success: false, message: 'Session expired. Please request a new OTP.' };
  if (Date.now() > s.expires)  { delete _demoStore[sessionId]; return { success: false, message: 'OTP has expired. Please request a new one.' }; }
  if (s.attempts >= 5)         { delete _demoStore[sessionId]; return { success: false, message: 'Too many incorrect attempts. Please request a new OTP.' }; }
  if (String(otp).trim() !== s.otp) {
    s.attempts++;
    return { success: false, message: `Incorrect OTP. ${5 - s.attempts} attempt(s) remaining.` };
  }
  delete _demoStore[sessionId];
  return { success: true, verificationToken: 'demo-token-' + Date.now(),
           message: 'Email verified successfully. Welcome to Showcase Portal!' };
}

async function _demoResendOTP(sessionId) {
  const s = _demoStore[sessionId];
  if (!s) return { success: false, message: 'Session expired. Please go back and try again.' };
  const otp = String(Math.floor(100000 + Math.random() * 900000));
  s.otp      = otp;
  s.expires  = Date.now() + 300000;
  s.attempts = 0;
  setTimeout(() => {
    alert('DEMO MODE – New OTP\n\nYour new demo OTP is: ' + otp);
  }, 200);
  return { success: true, expiresIn: 300, resendRemaining: 2,
           message: 'A new OTP has been sent to your registered email address.' };
}

/* =============================================
   PARTICLE NETWORK CANVAS
   ============================================= */
(function () {
  const canvas = document.getElementById('bgCanvas');
  const ctx = canvas.getContext('2d');
  const COLORS = ['#2563EB', '#06B6D4', '#7C3AED', '#3b82f6', '#a78bfa'];
  let W, H, particles;

  function Particle() { this.reset(); }
  Particle.prototype.reset = function () {
    this.x     = Math.random() * W;
    this.y     = Math.random() * H;
    this.r     = Math.random() * 1.8 + 0.8;
    this.vx    = (Math.random() - 0.5) * 0.45;
    this.vy    = (Math.random() - 0.5) * 0.45;
    this.color = COLORS[Math.floor(Math.random() * COLORS.length)];
    this.alpha = Math.random() * 0.45 + 0.15;
  };
  Particle.prototype.update = function () {
    this.x += this.vx; this.y += this.vy;
    if (this.x < 0) this.x = W; if (this.x > W) this.x = 0;
    if (this.y < 0) this.y = H; if (this.y > H) this.y = 0;
  };

  function resize() { W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight; }
  function init() {
    resize();
    const count = W < 640 ? 45 : 90;
    particles = Array.from({ length: count }, () => new Particle());
  }
  function draw() {
    ctx.clearRect(0, 0, W, H);
    particles.forEach(p => {
      p.update();
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.color; ctx.globalAlpha = p.alpha; ctx.fill();
    });
    const D = 120;
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const a = particles[i], b = particles[j];
        const dx = a.x - b.x, dy = a.y - b.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < D) {
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
          ctx.strokeStyle = a.color;
          ctx.globalAlpha = (1 - dist / D) * 0.15;
          ctx.lineWidth = 0.7; ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(draw);
  }
  window.addEventListener('resize', resize);
  init(); draw();
})();

/* =============================================
   ROLE CONFIGURATION
   ============================================= */
const ROLES = {
  student: {
    label:      'Student',
    icon:       'fa-solid fa-user-graduate',
    cls:        'student-grad',
    otpChannel: 'email',
  },
  faculty: {
    label:      'Faculty',
    icon:       'fa-solid fa-chalkboard-user',
    cls:        'faculty-grad',
    otpChannel: 'email',
  },
  parent: {
    label:      'Parent',
    icon:       'fa-solid fa-people-roof',
    cls:        'parent-grad',
    otpChannel: 'sms',
  },
  enterprise: {
    label:      'Enterprise',
    icon:       'fa-solid fa-building-columns',
    cls:        'enterprise-grad',
    otpChannel: 'email',
  },
};

/* =============================================
   STATE
   ============================================= */
let currentRole    = 'student';
let otpTimerHandle = null;
let resendHandle   = null;
let otpSecondsLeft = 300;
let formData       = {};
let currentSession = null;   // sessionId returned by backend after send-otp

/* =============================================
   ROLE SWITCHING
   ============================================= */
function switchRole(role) {
  currentRole = role;
  document.querySelectorAll('.role-tab').forEach(t => {
    t.classList.toggle('active', t.dataset.role === role);
  });
  document.querySelectorAll('.reg-form').forEach(f => {
    f.classList.toggle('active', f.id === `form-${role}`);
  });
  showCard('formCard');
}

/* =============================================
   CARD VISIBILITY
   ============================================= */
function showCard(id) {
  ['formCard', 'otpCard', 'successCard', 'loginCard'].forEach(c => {
    document.getElementById(c).classList.toggle('hidden', c !== id);
  });
}

/* =============================================
   VALIDATION HELPERS
   ============================================= */
function isValidEmail(v) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v).trim());
}
function isValidMobile(v) {
  return /^[6-9]\d{9}$/.test(String(v).trim());
}
function isStrongPassword(v) {
  return v.length >= 8 && /[a-zA-Z]/.test(v) && /[0-9]/.test(v);
}
function setMsg(form, text, type) {
  const el = form.querySelector('.msg');
  el.textContent = text;
  el.className = `msg ${type}`;
}
function markError(input) {
  input.classList.add('error');
  input.addEventListener('input', () => input.classList.remove('error'), { once: true });
}

/* =============================================
   REGISTRATION FORM SUBMIT HANDLERS
   ============================================= */
document.querySelectorAll('.reg-form').forEach(form => {
  form.addEventListener('submit', e => {
    e.preventDefault();
    handleRegSubmit(form, form.dataset.role);
  });
});

function handleRegSubmit(form, role) {
  const get = name => {
    const el = form.querySelector(`[name="${name}"]`);
    return el ? el.value.trim() : '';
  };

  const firstName = get('firstName');
  const lastName  = get('lastName');

  if (!firstName) {
    markError(form.querySelector('[name="firstName"]'));
    return setMsg(form, 'First name is required.', 'error');
  }
  if (!lastName) {
    markError(form.querySelector('[name="lastName"]'));
    return setMsg(form, 'Last name is required.', 'error');
  }

  if (role === 'student') {
    const email    = get('email');
    const password = get('password');
    if (!isValidEmail(email)) {
      markError(form.querySelector('[name="email"]'));
      return setMsg(form, 'Please enter a valid email address.', 'error');
    }
    if (!isStrongPassword(password)) {
      markError(form.querySelector('[name="password"]'));
      return setMsg(form, 'Password must be at least 8 characters with letters & numbers.', 'error');
    }
    formData = { role, firstName, lastName, email, password };
  }

  else if (role === 'faculty') {
    const facultyId = get('facultyId');
    const email     = get('email');
    const password  = get('password');
    if (!facultyId) {
      markError(form.querySelector('[name="facultyId"]'));
      return setMsg(form, 'Faculty ID is required.', 'error');
    }
    if (!isValidEmail(email)) {
      markError(form.querySelector('[name="email"]'));
      return setMsg(form, 'Please enter a valid email address.', 'error');
    }
    if (!isStrongPassword(password)) {
      markError(form.querySelector('[name="password"]'));
      return setMsg(form, 'Password must be at least 8 characters with letters & numbers.', 'error');
    }
    formData = { role, firstName, lastName, facultyId, email, password };
  }

  else if (role === 'parent') {
    const mobile = get('mobile');
    if (!isValidMobile(mobile)) {
      markError(form.querySelector('[name="mobile"]'));
      return setMsg(form, 'Please enter a valid 10-digit Indian mobile number.', 'error');
    }
    formData = { role, firstName, lastName, mobile };
  }

  else if (role === 'enterprise') {
    const company = get('company');
    const email   = get('email');
    if (!company) {
      markError(form.querySelector('[name="company"]'));
      return setMsg(form, 'Company name is required.', 'error');
    }
    if (!isValidEmail(email)) {
      markError(form.querySelector('[name="email"]'));
      return setMsg(form, 'Please enter a valid company email address.', 'error');
    }
    formData = { role, firstName, lastName, company, email };
  }

  requestOTP(formData, form);
}

/* =============================================
   API CALL – SEND OTP (real backend)
   ============================================= */
async function requestOTP(data, form) {
  const btn = form.querySelector('.btn-next');
  btn.disabled = true;
  btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Sending OTP…';

  try {
    let json;

    if (DEMO_MODE) {
      await new Promise(r => setTimeout(r, 900));
      json = await _demoSendOTP(data);
    } else {
      const res = await fetch(`${API_BASE}/api/auth/send-otp`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(data),
      });
      json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message || 'Failed to send OTP.');
    }

    currentSession = json.sessionId;
    otpSecondsLeft = json.expiresIn || 300;
    openOTPCard(data);

  } catch (err) {
    const msg = err.message.includes('fetch')
      ? 'Cannot connect to server. Please ensure the backend is running (npm start), or set DEMO_MODE = true in auth.js.'
      : err.message;
    setMsg(form, msg, 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = data.role === 'parent'
      ? 'Send OTP <i class="fa-solid fa-paper-plane"></i>'
      : 'Next <i class="fa-solid fa-arrow-right"></i>';
  }
}

/* =============================================
   OTP CARD – OPEN & SETUP
   ============================================= */
function openOTPCard(data) {
  const role    = ROLES[data.role];
  const channel = role.otpChannel;

  // Header
  document.getElementById('otpHead').innerHTML = `
    <div class="form-icon ${role.cls}"><i class="${role.icon}"></i></div>
    <div>
      <h2>OTP Verification</h2>
      <p>${role.label} – Secure Verification</p>
    </div>`;

  // Info text — never show OTP, only masked destination
  const info = document.getElementById('otpInfo');
  if (channel === 'sms') {
    info.innerHTML = `A 6-digit OTP has been sent via <strong>SMS</strong> to
      <strong>+91 ${data.mobile.slice(0, 2)}*****${data.mobile.slice(-3)}</strong>.
      <br/>Enter it below to verify your account.`;
  } else {
    info.innerHTML = `A 6-digit OTP has been sent to your <strong>email</strong> at
      <strong>${maskEmail(data.email)}</strong>.
      <br/>Please check your inbox and spam folder.`;
  }

  // Reset OTP boxes
  document.querySelectorAll('.otp-digit').forEach(d => {
    d.value = ''; d.classList.remove('error', 'filled');
  });
  const otpMsg = document.getElementById('otpMsg');
  otpMsg.textContent = '';
  otpMsg.className = 'msg';

  document.getElementById('btnVerify').disabled = false;

  showCard('otpCard');
  startOTPTimer(otpSecondsLeft);
  setupOTPBoxes();
  setTimeout(() => document.querySelector('.otp-digit').focus(), 300);
}

/* =============================================
   OTP COUNTDOWN TIMER
   ============================================= */
function startOTPTimer(seconds) {
  clearInterval(otpTimerHandle);
  clearTimeout(resendHandle);

  otpSecondsLeft = seconds;
  const display   = document.getElementById('countdown');
  const resendBtn = document.getElementById('btnResend');
  resendBtn.disabled = true;

  otpTimerHandle = setInterval(() => {
    otpSecondsLeft--;
    const m = String(Math.floor(otpSecondsLeft / 60)).padStart(2, '0');
    const s = String(otpSecondsLeft % 60).padStart(2, '0');
    display.textContent = `${m}:${s}`;
    display.classList.toggle('urgent', otpSecondsLeft <= 60);

    if (otpSecondsLeft <= 0) {
      clearInterval(otpTimerHandle);
      display.textContent = '00:00';
      setOTPMsg('OTP has expired. Please request a new one.', 'error');
      document.getElementById('btnVerify').disabled = true;
    }
  }, 1000);

  // Enable resend after 60 seconds
  resendHandle = setTimeout(() => { resendBtn.disabled = false; }, 60000);
}

/* =============================================
   OTP BOX – AUTO-ADVANCE, BACKSPACE & PASTE
   ============================================= */
function setupOTPBoxes() {
  const boxes = document.querySelectorAll('.otp-digit');
  // Remove old listeners by cloning
  boxes.forEach((box, i) => {
    const fresh = box.cloneNode(true);
    box.parentNode.replaceChild(fresh, box);
  });

  document.querySelectorAll('.otp-digit').forEach((box, i, all) => {
    box.addEventListener('input', () => {
      box.value = box.value.replace(/\D/g, '').slice(-1);
      box.classList.toggle('filled', box.value !== '');
      box.classList.remove('error');
      if (box.value && i < all.length - 1) all[i + 1].focus();
    });
    box.addEventListener('keydown', e => {
      if (e.key === 'Backspace' && !box.value && i > 0) all[i - 1].focus();
    });
    box.addEventListener('paste', e => {
      e.preventDefault();
      const pasted = (e.clipboardData || window.clipboardData)
        .getData('text').replace(/\D/g, '');
      [...pasted].slice(0, 6).forEach((ch, idx) => {
        if (all[idx]) { all[idx].value = ch; all[idx].classList.add('filled'); }
      });
      all[Math.min(pasted.length, 5)].focus();
    });
  });
}

/* =============================================
   API CALL – VERIFY OTP (real backend)
   ============================================= */
async function verifyOTP() {
  const boxes = document.querySelectorAll('.otp-digit');
  const otp   = [...boxes].map(b => b.value).join('');

  if (otp.length < 6) {
    boxes.forEach(b => { if (!b.value) b.classList.add('error'); });
    return setOTPMsg('Please enter all 6 digits of the OTP.', 'error');
  }
  if (!currentSession) {
    return setOTPMsg('Session expired. Please go back and try again.', 'error');
  }

  const btn = document.getElementById('btnVerify');
  btn.disabled = true;
  btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Verifying…';

  try {
    let json;

    if (DEMO_MODE) {
      await new Promise(r => setTimeout(r, 800));
      json = await _demoVerifyOTP(currentSession, otp);
      if (!json.success) throw new Error(json.message);
    } else {
      const res = await fetch(`${API_BASE}/api/auth/verify-otp`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ sessionId: currentSession, otp }),
      });
      json = await res.json();
      if (!res.ok || !json.success) {
        boxes.forEach(b => b.classList.add('error'));
        throw new Error(json.message || 'Incorrect OTP. Please try again.');
      }
    }

    sessionStorage.setItem('vToken', json.verificationToken || '');
    sessionStorage.setItem('vRole',  currentRole);
    clearInterval(otpTimerHandle);
    currentSession = null;
    showSuccessCard(json.message);

  } catch (err) {
    boxes.forEach(b => b.classList.add('error'));
    setOTPMsg(err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="fa-solid fa-shield-halved"></i> Verify OTP';
  }
}

/* =============================================
   API CALL – RESEND OTP (real backend)
   ============================================= */
async function resendOTP() {
  if (!currentSession) {
    return setOTPMsg('Session expired. Please go back and fill in your details again.', 'error');
  }

  const btn = document.getElementById('btnResend');
  btn.disabled = true;
  btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>';

  try {
    let json;

    if (DEMO_MODE) {
      await new Promise(r => setTimeout(r, 700));
      json = await _demoResendOTP(currentSession);
      if (!json.success) throw new Error(json.message);
    } else {
      const res = await fetch(`${API_BASE}/api/auth/resend-otp`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ sessionId: currentSession }),
      });
      json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message || 'Failed to resend OTP.');
    }

    otpSecondsLeft = json.expiresIn || 300;
    startOTPTimer(otpSecondsLeft);
    document.getElementById('btnVerify').disabled = false;
    document.querySelectorAll('.otp-digit').forEach(d => {
      d.value = ''; d.classList.remove('error', 'filled');
    });
    setOTPMsg('A new OTP has been sent to your registered email address.', 'success');
    setTimeout(() => {
      const el = document.getElementById('otpMsg');
      el.textContent = ''; el.className = 'msg';
    }, 4000);
    if (json.resendRemaining === 0) btn.style.display = 'none';

  } catch (err) {
    setOTPMsg(err.message, 'error');
    btn.disabled = false;
  } finally {
    btn.innerHTML = '<i class="fa-solid fa-rotate-right"></i> Resend OTP';
  }
}

/* =============================================
   SUCCESS CARD
   ============================================= */
function showSuccessCard(serverMessage) {
  const role = ROLES[currentRole];
  document.getElementById('successTitle').textContent = 'Verified Successfully!';
  document.getElementById('successMsg').textContent =
    serverMessage || `Email verified successfully. Welcome to Showcase Portal!`;

  showCard('successCard');

  setTimeout(() => {
    document.getElementById('progressFill').style.width = '100%';
  }, 100);

  // Redirect to role dashboard after 3 seconds
  setTimeout(() => {
    // Replace with actual dashboard URLs:
    // window.location.href = `/${currentRole}-dashboard`;
    window.location.href = 'index.html';
  }, 3200);
}

/* =============================================
   LOGIN TAB (existing users)
   ============================================= */
function showLoginTab(e, role) {
  e.preventDefault();
  currentRole = role;
  const cfg = ROLES[role];

  document.getElementById('loginHead').innerHTML = `
    <div class="form-icon ${cfg.cls}"><i class="${cfg.icon}"></i></div>
    <div>
      <h2>${cfg.label} Login</h2>
      <p>Sign in to your account</p>
    </div>`;

  // Parent uses mobile OTP — no password field
  document.getElementById('loginPwGroup').style.display =
    role === 'parent' ? 'none' : 'flex';

  document.getElementById('loginMsg').textContent = '';
  document.getElementById('loginMsg').className = 'msg';
  document.getElementById('loginForm').reset();
  showCard('loginCard');
}

function backToRegister(e) {
  e.preventDefault();
  showCard('formCard');
}

document.getElementById('loginForm').addEventListener('submit', async function (e) {
  e.preventDefault();
  const identifier = document.getElementById('loginIdentifier').value.trim();
  const password   = document.getElementById('loginPassword').value.trim();
  const role       = currentRole;

  if (!identifier) return setLoginMsg('Please enter your email, username or mobile.', 'error');
  if (role !== 'parent' && !password) return setLoginMsg('Please enter your password.', 'error');

  const btn = this.querySelector('.btn-next');
  btn.disabled = true;
  btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Signing in…';

  try {
    const res = await fetch(`${API_BASE}/login`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ role, identifier, password }),
    });

    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(json.message || 'Login failed.');

    // For parent login via OTP
    if (role === 'parent' && json.sessionId) {
      currentSession = json.sessionId;
      formData = { role, mobile: identifier, firstName: json.firstName || '' };
      otpSecondsLeft = json.expiresIn || 300;
      openOTPCard(formData);
      return;
    }

    sessionStorage.setItem('vToken', json.token || '');
    sessionStorage.setItem('vRole',  role);
    showSuccessCard(json.message);

  } catch (err) {
    const msg = err.message.includes('fetch')
      ? 'Cannot connect to server. Please ensure the backend is running.'
      : err.message;
    setLoginMsg(msg, 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = 'Login <i class="fa-solid fa-right-to-bracket"></i>';
  }
});

/* =============================================
   BACK TO FORM FROM OTP
   ============================================= */
function backToForm() {
  clearInterval(otpTimerHandle);
  clearTimeout(resendHandle);
  currentSession = null;
  showCard('formCard');
}

/* =============================================
   PASSWORD TOGGLE
   ============================================= */
function togglePw(btn) {
  const input = btn.previousElementSibling;
  const icon  = btn.querySelector('i');
  const hidden = input.type === 'password';
  input.type     = hidden ? 'text' : 'password';
  icon.className = hidden ? 'fa-solid fa-eye-slash' : 'fa-solid fa-eye';
}

function togglePwById(id, btn) {
  const input = document.getElementById(id);
  const icon  = btn.querySelector('i');
  const hidden = input.type === 'password';
  input.type     = hidden ? 'text' : 'password';
  icon.className = hidden ? 'fa-solid fa-eye-slash' : 'fa-solid fa-eye';
}

/* =============================================
   HELPERS
   ============================================= */
function setOTPMsg(text, type) {
  const el = document.getElementById('otpMsg');
  el.textContent = text;
  el.className = `msg ${type}`;
}

function setLoginMsg(text, type) {
  const el = document.getElementById('loginMsg');
  el.textContent = text;
  el.className = `msg ${type}`;
}

function maskEmail(email) {
  if (!email || !email.includes('@')) return email;
  const [user, domain] = email.split('@');
  return `${user.slice(0, 2)}***${user.slice(-1)}@${domain}`;
}

/* =============================================
   READ ROLE FROM URL PARAM
   e.g. auth.html?role=faculty
   ============================================= */
(function () {
  const role = new URLSearchParams(window.location.search).get('role');
  if (role && ROLES[role]) switchRole(role);
})();

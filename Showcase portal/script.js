/* =============================================
   INNOVATION PORTAL – script.js
   Arunachala College of Engineering for Women
   CSE Department
   ============================================= */

/* =============================================
   PARTICLE NETWORK CANVAS BACKGROUND
   ============================================= */
(function () {
  const canvas = document.getElementById('bgCanvas');
  const ctx    = canvas.getContext('2d');

  // Color palette matching the theme
  const COLORS = ['#2563EB', '#06B6D4', '#7C3AED', '#3b82f6', '#a78bfa'];

  let W, H, particles;

  // Particle constructor
  function Particle() {
    this.reset();
  }

  Particle.prototype.reset = function () {
    this.x    = Math.random() * W;
    this.y    = Math.random() * H;
    this.r    = Math.random() * 2 + 1;
    this.vx   = (Math.random() - 0.5) * 0.5;
    this.vy   = (Math.random() - 0.5) * 0.5;
    this.color = COLORS[Math.floor(Math.random() * COLORS.length)];
    this.alpha = Math.random() * 0.5 + 0.2;
  };

  Particle.prototype.update = function () {
    this.x += this.vx;
    this.y += this.vy;
    // Wrap around edges
    if (this.x < 0) this.x = W;
    if (this.x > W) this.x = 0;
    if (this.y < 0) this.y = H;
    if (this.y > H) this.y = 0;
  };

  function resize() {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }

  function init() {
    resize();
    // Fewer particles on mobile for performance
    const count = window.innerWidth < 640 ? 50 : 100;
    particles = Array.from({ length: count }, () => new Particle());
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);

    // Update & draw each particle dot
    particles.forEach(p => {
      p.update();
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = p.alpha;
      ctx.fill();
    });

    // Draw connecting lines between nearby particles
    const MAX_DIST = 130;
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const a = particles[i], b = particles[j];
        const dx = a.x - b.x, dy = a.y - b.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < MAX_DIST) {
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.strokeStyle = a.color;
          ctx.globalAlpha = (1 - dist / MAX_DIST) * 0.18;
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
      }
    }

    ctx.globalAlpha = 1;
    requestAnimationFrame(draw);
  }

  window.addEventListener('resize', () => { resize(); });
  init();
  draw();
})();

// ---- Portal configuration for each role ----
const portals = {
  student: {
    title:    "STUDENTS",
    subtitle: "Student Innovation Portal",
    icon:     "fa-solid fa-user-graduate",
    gradient: "linear-gradient(135deg, #1a4db5, #3b82f6)",
    btnColor: "linear-gradient(135deg, #1a4db5, #3b82f6)",
  },
  faculty: {
    title:    "FACULTY",
    subtitle: "Faculty Innovation Portal",
    icon:     "fa-solid fa-chalkboard-user",
    gradient: "linear-gradient(135deg, #0891b2, #06b6d4)",
    btnColor: "linear-gradient(135deg, #0891b2, #06b6d4)",
  },
  parent: {
    title:    "PARENTS",
    subtitle: "Parent Innovation Portal",
    icon:     "fa-solid fa-people-roof",
    gradient: "linear-gradient(135deg, #7c3aed, #a78bfa)",
    btnColor: "linear-gradient(135deg, #7c3aed, #a78bfa)",
  },
  enterprise: {
    title:    "ENTERPRISES HUB",
    subtitle: "Industry & Enterprise Portal",
    icon:     "fa-solid fa-building-columns",
    gradient: "linear-gradient(135deg, #0f766e, #14b8a6)",
    btnColor: "linear-gradient(135deg, #0f766e, #14b8a6)",
  },
};

// ---- DOM references ----
const overlay      = document.getElementById("loginModal");
const modalHeader  = document.getElementById("modalHeader");
const modalIcon    = document.getElementById("modalIcon");
const modalTitle   = document.getElementById("modalTitle");
const modalSub     = document.getElementById("modalSubtitle");
const loginForm    = document.getElementById("loginForm");
const usernameInput = document.getElementById("username");
const passwordInput = document.getElementById("password");
const formMessage  = document.getElementById("formMessage");
const btnLogin     = document.querySelector(".btn-login");
const eyeIcon      = document.getElementById("eyeIcon");

// ---- Open modal for a given role ----
function openModal(role) {
  const p = portals[role];

  // Populate modal header
  modalHeader.style.background = p.gradient;
  modalIcon.innerHTML = `<i class="${p.icon}"></i>`;
  modalTitle.textContent = p.title;
  modalSub.textContent   = p.subtitle;

  // Tint the login button to match the role color
  btnLogin.style.background = p.btnColor;

  // Reset form state
  loginForm.reset();
  clearMessage();

  // Show overlay
  overlay.classList.add("active");
  // Focus first input for accessibility
  setTimeout(() => usernameInput.focus(), 350);
}

// ---- Close modal ----
function closeModal() {
  overlay.classList.remove("active");
  loginForm.reset();
  clearMessage();
}

// ---- Close modal when clicking outside the box ----
overlay.addEventListener("click", function (e) {
  if (e.target === overlay) closeModal();
});

// ---- Close modal with Escape key ----
document.addEventListener("keydown", function (e) {
  if (e.key === "Escape" && overlay.classList.contains("active")) closeModal();
});

// ---- Form submission & validation ----
loginForm.addEventListener("submit", function (e) {
  e.preventDefault();

  const user = usernameInput.value.trim();
  const pass = passwordInput.value.trim();

  // Validation: both fields required
  if (!user || !pass) {
    showMessage("Please fill in all fields before logging in.", "error");
    return;
  }

  // Basic email/username length check
  if (user.length < 3) {
    showMessage("Please enter a valid email or username.", "error");
    return;
  }

  // Password minimum length
  if (pass.length < 6) {
    showMessage("Password must be at least 6 characters.", "error");
    return;
  }

  // ✅ Validation passed – show success
  showMessage("✓ Login successful! Redirecting…", "success");

  // Simulate redirect delay then close
  setTimeout(() => closeModal(), 2200);
});

// ---- Toggle password visibility ----
function togglePassword() {
  const isHidden = passwordInput.type === "password";
  passwordInput.type = isHidden ? "text" : "password";
  eyeIcon.className  = isHidden ? "fa-solid fa-eye-slash" : "fa-solid fa-eye";
}

// ---- Helper: show feedback message ----
function showMessage(text, type) {
  formMessage.textContent = text;
  formMessage.className   = `form-message ${type}`;
}

// ---- Helper: clear feedback message ----
function clearMessage() {
  formMessage.textContent = "";
  formMessage.className   = "form-message";
}

// ---- Clear error message when user starts typing ----
usernameInput.addEventListener("input", clearMessage);
passwordInput.addEventListener("input", clearMessage);

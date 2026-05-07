/* =========================================================
   SUBWAY ACCESS — Session & Cooldown Logic
   ---------------------------------------------------------
   SESSION_DURATION  : 4 minutes of browsing time
   COOLDOWN_DURATION : 10 minutes before re-entry allowed
   Storage keys kept in localStorage per device.
   ========================================================= */

const SESSION_DURATION  = 4 * 60 * 1000;   // 4 minutes in ms
const COOLDOWN_DURATION = 10 * 60 * 1000;  // 10 minutes in ms
const URGENT_THRESHOLD  = 60 * 1000;        // go red at 1 minute left

const KEY_SESSION_START  = 'subway_session_start';
const KEY_COOLDOWN_START = 'subway_cooldown_start';

// ── DOM refs ──────────────────────────────────────────────
const screenEntry   = document.getElementById('screen-entry');
const screenSession = document.getElementById('screen-session');
const screenLocked  = document.getElementById('screen-locked');

const btnEnter       = document.getElementById('btn-enter');
const timerDisplay   = document.getElementById('timer-display');
const progressBar    = document.getElementById('progress-bar');
const progressTrain  = document.getElementById('progress-train');
const cooldownDisplay = document.getElementById('cooldown-display');

let tickInterval = null;

// ── Helpers ───────────────────────────────────────────────
function showScreen(name) {
  [screenEntry, screenSession, screenLocked].forEach(s => s.classList.remove('active'));
  if (name === 'entry')   screenEntry.classList.add('active');
  if (name === 'session') screenSession.classList.add('active');
  if (name === 'locked')  screenLocked.classList.add('active');
}

function formatTime(ms) {
  if (ms < 0) ms = 0;
  const totalSecs = Math.ceil(ms / 1000);
  const mins = Math.floor(totalSecs / 60);
  const secs = totalSecs % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function clearStorageKeys() {
  localStorage.removeItem(KEY_SESSION_START);
  localStorage.removeItem(KEY_COOLDOWN_START);
}

// ── Session tick ──────────────────────────────────────────
function startSessionTick(sessionStart) {
  if (tickInterval) clearInterval(tickInterval);

  function tick() {
    const elapsed  = Date.now() - sessionStart;
    const remaining = SESSION_DURATION - elapsed;

    if (remaining <= 0) {
      // Session expired → start cooldown
      clearInterval(tickInterval);
      localStorage.removeItem(KEY_SESSION_START);
      localStorage.setItem(KEY_COOLDOWN_START, Date.now().toString());
      startCooldownTick(Date.now());
      return;
    }

    // Update timer display
    timerDisplay.textContent = formatTime(remaining);
    timerDisplay.classList.toggle('urgent', remaining <= URGENT_THRESHOLD);

    // Update progress bar (shrinks left → right as time runs out)
    const pct = (remaining / SESSION_DURATION) * 100;
    progressBar.style.transform = `scaleX(${pct / 100})`;

    // Move train emoji along the track
    const trainPct = 100 - pct; // train travels left-to-right
    progressTrain.style.left = `calc(${trainPct}% - 20px)`;
  }

  tick(); // run immediately
  tickInterval = setInterval(tick, 500);
}

// ── Cooldown tick ─────────────────────────────────────────
function startCooldownTick(cooldownStart) {
  showScreen('locked');
  if (tickInterval) clearInterval(tickInterval);

  function tick() {
    const elapsed   = Date.now() - cooldownStart;
    const remaining = COOLDOWN_DURATION - elapsed;

    if (remaining <= 0) {
      // Cooldown done → back to entry
      clearInterval(tickInterval);
      clearStorageKeys();
      cooldownDisplay.textContent = '0:00';
      showScreen('entry');
      return;
    }

    cooldownDisplay.textContent = formatTime(remaining);
  }

  tick();
  tickInterval = setInterval(tick, 500);
}

// ── Boot: check state on load ─────────────────────────────
function boot() {
  const rawSession  = localStorage.getItem(KEY_SESSION_START);
  const rawCooldown = localStorage.getItem(KEY_COOLDOWN_START);

  if (rawCooldown) {
    // Mid-cooldown
    const cooldownStart = parseInt(rawCooldown, 10);
    const elapsed = Date.now() - cooldownStart;
    if (elapsed < COOLDOWN_DURATION) {
      showScreen('locked');
      startCooldownTick(cooldownStart);
      return;
    } else {
      // Cooldown already finished while away
      clearStorageKeys();
      showScreen('entry');
      return;
    }
  }

  if (rawSession) {
    // Mid-session
    const sessionStart = parseInt(rawSession, 10);
    const elapsed = Date.now() - sessionStart;
    if (elapsed < SESSION_DURATION) {
      showScreen('session');
      startSessionTick(sessionStart);
      return;
    } else {
      // Session expired while away → go straight to cooldown
      const cooldownStart = sessionStart + SESSION_DURATION;
      localStorage.removeItem(KEY_SESSION_START);
      localStorage.setItem(KEY_COOLDOWN_START, cooldownStart.toString());
      const cooldownElapsed = Date.now() - cooldownStart;
      if (cooldownElapsed < COOLDOWN_DURATION) {
        showScreen('locked');
        startCooldownTick(cooldownStart);
      } else {
        clearStorageKeys();
        showScreen('entry');
      }
      return;
    }
  }

  // Fresh state
  showScreen('entry');
}

// ── Enter button ──────────────────────────────────────────
btnEnter.addEventListener('click', () => {
  // Animate turnstile spin-through
  const turnstile = document.getElementById('turnstile-entry');
  turnstile.style.animationDuration = '0.4s';
  turnstile.style.filter = 'drop-shadow(0 0 12px gold)';

  setTimeout(() => {
    const sessionStart = Date.now();
    localStorage.setItem(KEY_SESSION_START, sessionStart.toString());
    // Reset progress bar
    progressBar.style.transform = 'scaleX(1)';
    progressTrain.style.left = '0px';
    timerDisplay.textContent = formatTime(SESSION_DURATION);
    timerDisplay.classList.remove('urgent');
    showScreen('session');
    startSessionTick(sessionStart);
  }, 450);
});

// ── Init ──────────────────────────────────────────────────
boot();

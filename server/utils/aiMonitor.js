// utils/aiMonitor.js
// Enhanced AI service health monitor with metrics, alert history, and email notifications.

const axios = require('axios');

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000';
const CHECK_INTERVAL_MS = 30_000; // 30 seconds

// ── State ─────────────────────────────────────────────────────────────────────

let state = {
  available: false,
  lastChecked: null,
  lastDownAt: null,
  lastUpAt: null,
  // Uptime tracking
  uptimeStart: Date.now(),
  totalChecks: 0,
  successChecks: 0,
  // Response time (ms) — rolling window of last 20 checks
  responseTimes: [],
  // Alert history — last 50 events
  alertHistory: [],
  // Service info from /health endpoint
  serviceVersion: null,
  serviceModels: null,
  // Consecutive failure count (for alert dedup)
  consecutiveFailures: 0,
  consecutiveSuccesses: 0,
};

// ── Helpers ───────────────────────────────────────────────────────────────────

function addAlert(type, message) {
  state.alertHistory.unshift({ type, message, timestamp: new Date().toISOString() });
  if (state.alertHistory.length > 50) state.alertHistory.pop();
}

function avgResponseTime() {
  if (!state.responseTimes.length) return null;
  const sum = state.responseTimes.reduce((a, b) => a + b, 0);
  return Math.round(sum / state.responseTimes.length);
}

function uptimePercent() {
  if (state.totalChecks === 0) return 100;
  return Math.round((state.successChecks / state.totalChecks) * 1000) / 10;
}

// ── Email alert ───────────────────────────────────────────────────────────────

async function sendAIAlertEmail(type, details) {
  const adminEmail = process.env.ADMIN_EMAIL || process.env.EMAIL_USER;
  if (!adminEmail) {
    console.warn('[aiMonitor] ADMIN_EMAIL not set — skipping alert email');
    return;
  }

  const nodemailer = require('nodemailer');
  const transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port: Number(process.env.EMAIL_PORT) || 587,
    secure: false,
    auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
  });

  const isDown = type === 'down';
  const color = isDown ? '#ef4444' : '#10b981';
  const icon = isDown ? '🔴' : '🟢';
  const title = isDown ? 'AI Service is DOWN' : 'AI Service Recovered';
  const year = new Date().getFullYear();
  const now = new Date().toLocaleString();

  const html = `
    <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:540px;margin:0 auto;background:#f8f9ff;border-radius:16px;overflow:hidden;">
      <div style="background:linear-gradient(135deg,#6366f1,#a855f7);padding:28px 24px;text-align:center;">
        <h1 style="color:#fff;margin:0;font-size:22px;font-weight:800;">RecruitAI</h1>
        <p style="color:rgba(255,255,255,0.8);margin:4px 0 0;font-size:13px;">System Alert</p>
      </div>
      <div style="padding:28px 24px;">
        <div style="background:${isDown ? '#fef2f2' : '#f0fdf4'};border:1px solid ${isDown ? '#fecaca' : '#bbf7d0'};border-radius:12px;padding:20px;margin-bottom:20px;text-align:center;">
          <p style="font-size:32px;margin:0 0 8px;">${icon}</p>
          <h2 style="color:${color};margin:0 0 6px;font-size:18px;">${title}</h2>
          <p style="color:#6b7280;font-size:13px;margin:0;">${now}</p>
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:13px;color:#374151;">
          <tr style="border-bottom:1px solid #e5e7eb;">
            <td style="padding:8px 4px;font-weight:600;color:#6b7280;">Status</td>
            <td style="padding:8px 4px;font-weight:700;color:${color};">${isDown ? 'UNAVAILABLE' : 'AVAILABLE'}</td>
          </tr>
          <tr style="border-bottom:1px solid #e5e7eb;">
            <td style="padding:8px 4px;font-weight:600;color:#6b7280;">Details</td>
            <td style="padding:8px 4px;">${details}</td>
          </tr>
          <tr style="border-bottom:1px solid #e5e7eb;">
            <td style="padding:8px 4px;font-weight:600;color:#6b7280;">Uptime</td>
            <td style="padding:8px 4px;">${uptimePercent()}%</td>
          </tr>
          <tr>
            <td style="padding:8px 4px;font-weight:600;color:#6b7280;">Avg Response</td>
            <td style="padding:8px 4px;">${avgResponseTime() !== null ? avgResponseTime() + ' ms' : 'N/A'}</td>
          </tr>
        </table>
        <div style="margin-top:20px;text-align:center;">
          <a href="${process.env.CLIENT_URL || 'http://localhost:5173'}/system-admin/ai-health"
            style="display:inline-block;background:linear-gradient(135deg,#6366f1,#a855f7);color:#fff;text-decoration:none;
                   padding:12px 28px;border-radius:10px;font-size:14px;font-weight:700;">
            View AI Health Dashboard
          </a>
        </div>
      </div>
      <div style="background:#f3f4f6;padding:14px 24px;text-align:center;">
        <p style="color:#9ca3af;font-size:11px;margin:0;">© ${year} RecruitAI · Automated System Alert</p>
      </div>
    </div>
  `;

  try {
    await transporter.sendMail({
      from: `"RecruitAI Alerts" <${process.env.EMAIL_FROM || process.env.EMAIL_USER}>`,
      to: adminEmail,
      subject: `${icon} RecruitAI: ${title}`,
      html,
    });
    console.info(`[aiMonitor] Alert email sent to ${adminEmail}: ${title}`);
  } catch (err) {
    console.error('[aiMonitor] Failed to send alert email:', err.message);
  }
}

// ── Health check ──────────────────────────────────────────────────────────────

const checkHealth = async () => {
  const start = Date.now();
  state.totalChecks++;

  try {
    const { data } = await axios.get(`${AI_SERVICE_URL}/health`, { timeout: 5000 });
    const responseTime = Date.now() - start;

    // Rolling window — keep last 20
    state.responseTimes.push(responseTime);
    if (state.responseTimes.length > 20) state.responseTimes.shift();

    const wasDown = !state.available;
    state.available = true;
    state.lastChecked = new Date();
    state.successChecks++;
    state.consecutiveFailures = 0;
    state.consecutiveSuccesses++;

    // Capture service info from /health response
    if (data.version) state.serviceVersion = data.version;
    if (data.models)  state.serviceModels  = data.models;

    // Recovery alert — only on first success after being down
    if (wasDown && state.consecutiveSuccesses === 1) {
      state.lastUpAt = new Date();
      const downDuration = state.lastDownAt
        ? Math.round((Date.now() - new Date(state.lastDownAt).getTime()) / 1000)
        : null;
      const msg = downDuration
        ? `AI service recovered after ${downDuration}s downtime. Response time: ${responseTime}ms`
        : `AI service is back online. Response time: ${responseTime}ms`;
      addAlert('recovery', msg);
      sendAIAlertEmail('up', msg).catch(() => {});
    }

  } catch (err) {
    const wasUp = state.available;
    state.available = false;
    state.lastChecked = new Date();
    state.consecutiveSuccesses = 0;
    state.consecutiveFailures++;

    // Alert on first failure (transition from up→down) OR on first-ever check failure
    if (wasUp && state.consecutiveFailures === 1) {
      // Service just went down
      state.lastDownAt = new Date();
      const msg = `Health check failed: ${err.message}`;
      addAlert('outage', msg);
      sendAIAlertEmail('down', msg).catch(() => {});
    } else if (state.totalChecks === 1) {
      // Server just started and AI is already down — still notify admin
      state.lastDownAt = new Date();
      const msg = `AI service unreachable on startup: ${err.message}`;
      addAlert('outage', msg);
      sendAIAlertEmail('down', msg).catch(() => {});
    }
  }
};

// ── Public API ────────────────────────────────────────────────────────────────

let intervalId = null;

const start = () => {
  checkHealth();
  intervalId = setInterval(checkHealth, CHECK_INTERVAL_MS);
};

const stop = () => {
  if (intervalId) clearInterval(intervalId);
};

/** Returns a snapshot of all metrics for the API endpoint */
const getStatus = () => ({
  available: state.available,
  lastChecked: state.lastChecked,
  lastDownAt: state.lastDownAt,
  lastUpAt: state.lastUpAt,
  uptimePercent: uptimePercent(),
  totalChecks: state.totalChecks,
  successChecks: state.successChecks,
  avgResponseTime: avgResponseTime(),
  latestResponseTime: state.responseTimes[state.responseTimes.length - 1] ?? null,
  responseTimes: [...state.responseTimes],
  alertHistory: [...state.alertHistory],
  serviceVersion: state.serviceVersion,
  serviceModels: state.serviceModels,
  consecutiveFailures: state.consecutiveFailures,
  aiServiceUrl: AI_SERVICE_URL,
});

/** Force an immediate health check (used by the manual refresh endpoint) */
const forceCheck = async () => {
  await checkHealth();
  return getStatus();
};

module.exports = { start, stop, getStatus, forceCheck };

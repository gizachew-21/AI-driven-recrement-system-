const nodemailer = require('nodemailer');

// ── Shared transporter ────────────────────────────────────────────────────────
const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST,
  port: Number(process.env.EMAIL_PORT) || 587,
  secure: false, // STARTTLS
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

const FROM = `"RecruitAI" <${process.env.EMAIL_FROM}>`;
const YEAR = new Date().getFullYear();

const footer = `
  <div style="background:#f3f4f6;padding:16px 24px;text-align:center;">
    <p style="color:#9ca3af;font-size:11px;margin:0;">© ${YEAR} RecruitAI · All rights reserved</p>
  </div>
`;

const header = (subtitle) => `
  <div style="background:linear-gradient(135deg,#6366f1,#a855f7);padding:32px 24px;text-align:center;">
    <h1 style="color:#fff;margin:0;font-size:24px;font-weight:800;letter-spacing:-0.5px;">RecruitAI</h1>
    <p style="color:rgba(255,255,255,0.8);margin:6px 0 0;font-size:13px;">${subtitle}</p>
  </div>
`;

// ── HR Approval email ─────────────────────────────────────────────────────────
const sendHRApprovalEmail = async ({ name, email, loginUrl }) => {
  const url = loginUrl || `${process.env.CLIENT_URL || 'http://localhost:5173'}/login`;

  await transporter.sendMail({
    from: FROM,
    to: email,
    subject: 'Your RecruitAI HR Account Has Been Approved',
    html: `
      <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:520px;margin:0 auto;background:#f8f9ff;border-radius:16px;overflow:hidden;">
        ${header('Account Approved')}
        <div style="padding:32px 24px;">
          <p style="color:#374151;font-size:15px;margin:0 0 8px;">Hi <strong>${name}</strong>,</p>
          <p style="color:#6b7280;font-size:14px;margin:0 0 20px;line-height:1.7;">
            Great news! Your HR / Recruiter account on <strong>RecruitAI</strong> has been
            <strong style="color:#16a34a;">approved</strong> by our system administrator.
            You can now log in and start using the platform.
          </p>

          <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:20px;margin-bottom:24px;">
            <p style="color:#15803d;font-size:14px;margin:0 0 6px;font-weight:600;">✅ What you can do now:</p>
            <ul style="color:#166534;font-size:13px;margin:0;padding-left:18px;line-height:1.8;">
              <li>Post and manage job listings</li>
              <li>Review candidate applications</li>
              <li>Use AI-powered resume analysis</li>
              <li>Shortlist and communicate with candidates</li>
            </ul>
          </div>

          <div style="text-align:center;margin-bottom:24px;">
            <a href="${url}"
              style="display:inline-block;background:linear-gradient(135deg,#6366f1,#a855f7);color:#fff;text-decoration:none;
                     padding:14px 36px;border-radius:10px;font-size:15px;font-weight:700;letter-spacing:0.3px;">
              Log In to RecruitAI
            </a>
          </div>

          <p style="color:#9ca3af;font-size:12px;margin:0;line-height:1.6;">
            If you did not register for a RecruitAI account, please ignore this email or
            contact our support team.
          </p>
        </div>
        ${footer}
      </div>
    `,
  });
};

// ── HR Rejection email ────────────────────────────────────────────────────────
const sendHRRejectionEmail = async ({ name, email }) => {
  await transporter.sendMail({
    from: FROM,
    to: email,
    subject: 'Update on Your RecruitAI HR Account Request',
    html: `
      <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:520px;margin:0 auto;background:#f8f9ff;border-radius:16px;overflow:hidden;">
        ${header('Account Registration Update')}
        <div style="padding:32px 24px;">
          <p style="color:#374151;font-size:15px;margin:0 0 8px;">Hi <strong>${name}</strong>,</p>
          <p style="color:#6b7280;font-size:14px;margin:0 0 20px;line-height:1.7;">
            Thank you for your interest in joining <strong>RecruitAI</strong> as an HR / Recruiter.
            After reviewing your registration, we were unable to approve your account at this time.
          </p>

          <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:12px;padding:20px;margin-bottom:24px;">
            <p style="color:#b91c1c;font-size:13px;margin:0;line-height:1.7;">
              If you believe this is a mistake or would like more information, please reach out to
              our support team and we'll be happy to assist you.
            </p>
          </div>

          <p style="color:#9ca3af;font-size:12px;margin:0;line-height:1.6;">
            You are welcome to re-apply with updated information if your circumstances change.
          </p>
        </div>
        ${footer}
      </div>
    `,
  });
};

module.exports = { sendHRApprovalEmail, sendHRRejectionEmail };

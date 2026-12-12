const nodemailer = require('nodemailer');

// Create a reusable transporter using SMTP configuration from .env
const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST,
  port: Number(process.env.EMAIL_PORT) || 587,
  secure: false, // true for 465, false for other ports
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

/**
 * Send an alert to the system administrator when the AI service fails.
 * @param {string} subject - Email subject line.
 * @param {string} text - Plain‑text body.
 */
const notifyAdmin = async (subject, text) => {
  const admin = process.env.ADMIN_EMAIL;
  if (!admin) {
    console.warn('ADMIN_EMAIL not set – cannot send AI‑down alert');
    return;
  }
  try {
    await transporter.sendMail({
      from: `"Job Matcher" <${process.env.EMAIL_USER}>`,
      to: admin,
      subject,
      text,
    });
    console.info('Admin notified of AI service outage');
  } catch (err) {
    console.error('Failed to send admin notification:', err.message);
  }
};

module.exports = { notifyAdmin };

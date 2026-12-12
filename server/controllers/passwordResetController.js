const crypto = require('crypto');
const nodemailer = require('nodemailer');
const User = require('../models/User');

// ── Nodemailer transporter ────────────────────────────────────────────────────
const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST,
  port: Number(process.env.EMAIL_PORT) || 587,
  secure: false, // STARTTLS
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

// Generate a cryptographically random 6-digit OTP
const generateOTP = () =>
  String(crypto.randomInt(100000, 999999));

// ── POST /api/auth/forgot-password ────────────────────────────────────────────
const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ message: 'Email is required' });

    const user = await User.findOne({ email: email.toLowerCase().trim() });

    // Always return 200 to avoid user enumeration
    if (!user) {
      return res.json({ message: 'If that email is registered, a reset code has been sent.' });
    }

    const otp = generateOTP();
    const expiry = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

    user.resetOTP = otp;
    user.resetOTPExpiry = expiry;
    await user.save({ validateBeforeSave: false });

    // Send email
    await transporter.sendMail({
      from: `"RecruitAI" <${process.env.EMAIL_FROM}>`,
      to: user.email,
      subject: 'Your RecruitAI Password Reset Code',
      html: `
        <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:480px;margin:0 auto;background:#f8f9ff;border-radius:16px;overflow:hidden;">
          <div style="background:linear-gradient(135deg,#6366f1,#a855f7);padding:32px 24px;text-align:center;">
            <h1 style="color:#fff;margin:0;font-size:24px;font-weight:800;letter-spacing:-0.5px;">RecruitAI</h1>
            <p style="color:rgba(255,255,255,0.8);margin:6px 0 0;font-size:13px;">Password Reset Request</p>
          </div>
          <div style="padding:32px 24px;">
            <p style="color:#374151;font-size:15px;margin:0 0 8px;">Hi <strong>${user.name}</strong>,</p>
            <p style="color:#6b7280;font-size:14px;margin:0 0 24px;line-height:1.6;">
              We received a request to reset your password. Use the verification code below.
              It expires in <strong>15 minutes</strong>.
            </p>
            <div style="background:#fff;border:2px dashed #6366f1;border-radius:12px;padding:24px;text-align:center;margin-bottom:24px;">
              <p style="color:#6b7280;font-size:12px;text-transform:uppercase;letter-spacing:2px;margin:0 0 8px;">Your Reset Code</p>
              <p style="color:#4f46e5;font-size:40px;font-weight:900;letter-spacing:12px;margin:0;font-family:monospace;">${otp}</p>
            </div>
            <p style="color:#9ca3af;font-size:12px;margin:0;line-height:1.6;">
              If you didn't request this, you can safely ignore this email. Your password will not change.
            </p>
          </div>
          <div style="background:#f3f4f6;padding:16px 24px;text-align:center;">
            <p style="color:#9ca3af;font-size:11px;margin:0;">© ${new Date().getFullYear()} RecruitAI · All rights reserved</p>
          </div>
        </div>
      `,
    });

    res.json({ message: 'If that email is registered, a reset code has been sent.' });
  } catch (err) {
    console.error('forgotPassword error:', err);
    res.status(500).json({ message: 'Failed to send reset email. Please try again.' });
  }
};

// ── POST /api/auth/verify-reset-code ─────────────────────────────────────────
const verifyResetCode = async (req, res) => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) return res.status(400).json({ message: 'Email and code are required' });

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user || !user.resetOTP || !user.resetOTPExpiry) {
      return res.status(400).json({ message: 'Invalid or expired reset code' });
    }

    if (user.resetOTP !== String(otp).trim()) {
      return res.status(400).json({ message: 'Incorrect verification code' });
    }

    if (new Date() > user.resetOTPExpiry) {
      return res.status(400).json({ message: 'Reset code has expired. Please request a new one.' });
    }

    res.json({ message: 'Code verified successfully' });
  } catch (err) {
    console.error('verifyResetCode error:', err);
    res.status(500).json({ message: err.message });
  }
};

// ── POST /api/auth/reset-password ─────────────────────────────────────────────
const resetPassword = async (req, res) => {
  try {
    const { email, otp, newPassword } = req.body;
    if (!email || !otp || !newPassword) {
      return res.status(400).json({ message: 'Email, code, and new password are required' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user || !user.resetOTP || !user.resetOTPExpiry) {
      return res.status(400).json({ message: 'Invalid or expired reset code' });
    }

    if (user.resetOTP !== String(otp).trim()) {
      return res.status(400).json({ message: 'Incorrect verification code' });
    }

    if (new Date() > user.resetOTPExpiry) {
      return res.status(400).json({ message: 'Reset code has expired. Please request a new one.' });
    }

    // Update password and clear OTP fields
    user.password = newPassword; // pre-save hook will hash it
    user.resetOTP = null;
    user.resetOTPExpiry = null;
    await user.save();

    res.json({ message: 'Password reset successfully. You can now log in.' });
  } catch (err) {
    console.error('resetPassword error:', err);
    res.status(500).json({ message: err.message });
  }
};

module.exports = { forgotPassword, verifyResetCode, resetPassword };

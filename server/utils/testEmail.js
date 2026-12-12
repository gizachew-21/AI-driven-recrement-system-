/**
 * Quick diagnostic script to test SMTP email delivery.
 * Run: node utils/testEmail.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const nodemailer = require('nodemailer');

const run = async () => {
  const { EMAIL_HOST, EMAIL_PORT, EMAIL_USER, EMAIL_PASS, EMAIL_FROM } = process.env;

  console.log('--- SMTP Configuration ---');
  console.log('  HOST:', EMAIL_HOST || '(not set)');
  console.log('  PORT:', EMAIL_PORT || '(not set)');
  console.log('  USER:', EMAIL_USER || '(not set)');
  console.log('  PASS:', EMAIL_PASS ? `${EMAIL_PASS.slice(0, 4)}****` : '(not set)');
  console.log('  FROM:', EMAIL_FROM || '(not set)');
  console.log('');

  if (!EMAIL_HOST || !EMAIL_USER || !EMAIL_PASS) {
    console.error('❌ SMTP not fully configured. Set EMAIL_HOST, EMAIL_USER, and EMAIL_PASS in .env');
    process.exit(1);
  }

  const transporter = nodemailer.createTransport({
    host: EMAIL_HOST,
    port: parseInt(EMAIL_PORT) || 587,
    secure: parseInt(EMAIL_PORT) === 465,
    auth: {
      user: EMAIL_USER,
      pass: EMAIL_PASS,
    },
  });

  // Step 1: Verify connection
  console.log('Step 1: Verifying SMTP connection...');
  try {
    await transporter.verify();
    console.log('✅ SMTP connection verified successfully!\n');
  } catch (err) {
    console.error('❌ SMTP connection FAILED:', err.message);
    console.error('   Full error:', err);
    console.log('\n--- Common fixes ---');
    console.log('  1. If using Gmail: Enable 2FA and generate a new App Password');
    console.log('     → https://myaccount.google.com/apppasswords');
    console.log('  2. Check that EMAIL_USER and EMAIL_PASS are correct');
    console.log('  3. Make sure your network/firewall allows outbound on port', EMAIL_PORT || 587);
    process.exit(1);
  }

  // Step 2: Send a test email
  console.log('Step 2: Sending test email to', EMAIL_USER, '...');
  try {
    const info = await transporter.sendMail({
      from: `"RecruitAI Test" <${EMAIL_FROM || EMAIL_USER}>`,
      to: EMAIL_USER,
      subject: '✅ RecruitAI Email Test — SMTP is working!',
      text: 'If you received this email, your SMTP configuration is correct and shortlist notifications will work.',
      html: '<h2 style="color: #4f46e5;">✅ SMTP is working!</h2><p>If you received this email, your RecruitAI shortlist notifications are properly configured.</p>',
    });
    console.log('✅ Test email sent successfully!');
    console.log('   MessageID:', info.messageId);
    console.log('   Response:', info.response);
    console.log('\n📬 Check your inbox (and spam folder) at:', EMAIL_USER);
  } catch (err) {
    console.error('❌ Failed to send test email:', err.message);
    console.error('   Full error:', err);
  }

  process.exit(0);
};

run();

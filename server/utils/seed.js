/**
 * Seed script: creates or force-updates system_admin and hr accounts.
 * Safe to run multiple times.
 * Run: node utils/seed.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const mongoose = require('mongoose');
const User = require('../models/User');

const accounts = [
  {
    name: 'System Administrator',
    email: 'sysadmin@recruitai.com',
    password: 'SysAdmin@123',
    role: 'system_admin',
  },
  {
    name: 'HR Manager',
    email: 'hr@recruitai.com',
    password: 'HRAdmin@123',
    role: 'hr',
    companyName: 'RecruitAI Solutions',
  },
  // Old admin email — update role to hr so it still works
  {
    name: 'HR Admin',
    email: 'admin@recruitai.com',
    password: 'Admin@123',
    role: 'hr',
    companyName: 'RecruitAI Solutions',
  },
  // Aman HR user to demonstrate isolation
  {
    name: 'Aman',
    email: 'aman@recruitai.com',
    password: 'Aman@123',
    role: 'hr',
    companyName: "Aman's Company",
  },
];

const seed = async () => {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected to MongoDB');

  for (const account of accounts) {
    const existing = await User.findOne({ email: account.email });

    if (existing) {
      // Update via the document so the pre-save hook hashes the password correctly
      existing.name = account.name;
      existing.role = account.role;
      existing.password = account.password; // pre-save hook will hash this
      existing.companyName = account.companyName || '';
      existing.isActive = true;
      await existing.save();
      console.log(`Updated  [${account.role}]: ${account.email} / ${account.password} (${account.companyName || 'no company'})`);
    } else {
      await User.create({
        name: account.name,
        email: account.email,
        password: account.password, // pre-save hook hashes this
        role: account.role,
        companyName: account.companyName || '',
        isActive: true,
      });
      console.log(`Created  [${account.role}]: ${account.email} / ${account.password} (${account.companyName || 'no company'})`);
    }
  }

  console.log('\nAll accounts ready:');
  console.log('  sysadmin@recruitai.com  /  SysAdmin@123  (system_admin)');
  console.log('  hr@recruitai.com        /  HRAdmin@123   (hr - RecruitAI Solutions)');
  console.log('  admin@recruitai.com     /  Admin@123     (hr - RecruitAI Solutions)');
  console.log("  aman@recruitai.com      /  Aman@123      (hr - Aman's Company)");
  process.exit(0);
};

seed().catch((err) => { console.error(err); process.exit(1); });

/**
 * Debug script — run: node utils/debugAuth.js
 * Shows all users in DB and tests password comparison directly.
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');

const testPasswords = {
  'sysadmin@recruitai.com': 'SysAdmin@123',
  'hr@recruitai.com': 'HRAdmin@123',
  'admin@recruitai.com': 'Admin@123',
};

const run = async () => {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('✅ Connected to MongoDB\n');

  const users = await User.find({});
  console.log(`Found ${users.length} user(s) in DB:\n`);

  for (const u of users) {
    const testPwd = testPasswords[u.email];
    let pwdOk = 'N/A (no test password defined)';

    if (testPwd) {
      const match = await bcrypt.compare(testPwd, u.password);
      pwdOk = match ? '✅ Password OK' : '❌ Password MISMATCH';
    }

    console.log(`Email    : ${u.email}`);
    console.log(`Role     : ${u.role}`);
    console.log(`isActive : ${u.isActive}`);
    console.log(`PwdHash  : ${u.password ? u.password.substring(0, 30) + '...' : '❌ MISSING'}`);
    console.log(`PwdTest  : ${pwdOk}`);
    console.log('---');
  }

  // If sysadmin doesn't exist, create it fresh right now
  const sysadmin = users.find(u => u.email === 'sysadmin@recruitai.com');
  if (!sysadmin) {
    console.log('\n⚠️  sysadmin not found — creating now...');
    const created = await User.create({
      name: 'System Administrator',
      email: 'sysadmin@recruitai.com',
      password: 'SysAdmin@123',
      role: 'system_admin',
      isActive: true,
    });
    console.log(`✅ Created: ${created.email} / SysAdmin@123`);
  } else if (sysadmin.role !== 'system_admin' || !sysadmin.isActive) {
    console.log('\n⚠️  sysadmin exists but role/active is wrong — fixing...');
    sysadmin.role = 'system_admin';
    sysadmin.isActive = true;
    sysadmin.password = 'SysAdmin@123';
    await sysadmin.save();
    console.log('✅ Fixed sysadmin account');
  }

  process.exit(0);
};

run().catch(err => { console.error('❌ Error:', err.message); process.exit(1); });

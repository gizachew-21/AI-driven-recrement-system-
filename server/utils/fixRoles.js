/**
 * One-time fix: updates old 'admin' role to 'hr' using raw MongoDB
 * to bypass Mongoose enum validation.
 * Run: node utils/fixRoles.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const run = async () => {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected to MongoDB');

  const col = mongoose.connection.db.collection('users');

  // Fix old 'admin' role -> 'hr'
  const fix = await col.updateMany(
    { role: 'admin' },
    { $set: { role: 'hr', isActive: true } }
  );
  console.log(`Fixed ${fix.modifiedCount} user(s) with old 'admin' role -> 'hr'`);

  // Ensure sysadmin exists with correct password
  const sysHash = await bcrypt.hash('SysAdmin@123', 12);
  const sysResult = await col.updateOne(
    { email: 'sysadmin@recruitai.com' },
    {
      $set: {
        name: 'System Administrator',
        role: 'system_admin',
        password: sysHash,
        isActive: true,
        updatedAt: new Date(),
      },
      $setOnInsert: { createdAt: new Date() },
    },
    { upsert: true }
  );
  console.log(`sysadmin@recruitai.com: ${sysResult.upsertedCount ? 'created' : 'updated'}`);

  // Ensure hr account exists
  const hrHash = await bcrypt.hash('HRAdmin@123', 12);
  const hrResult = await col.updateOne(
    { email: 'hr@recruitai.com' },
    {
      $set: {
        name: 'HR Manager',
        role: 'hr',
        password: hrHash,
        isActive: true,
        updatedAt: new Date(),
      },
      $setOnInsert: { createdAt: new Date() },
    },
    { upsert: true }
  );
  console.log(`hr@recruitai.com: ${hrResult.upsertedCount ? 'created' : 'updated'}`);

  // Verify all 3 accounts
  console.log('\nFinal state:');
  const accounts = await col.find(
    { email: { $in: ['sysadmin@recruitai.com', 'hr@recruitai.com', 'admin@recruitai.com'] } },
    { projection: { email: 1, role: 1, isActive: 1 } }
  ).toArray();
  accounts.forEach(a => console.log(`  ${a.email} | role: ${a.role} | active: ${a.isActive}`));

  console.log('\nLogin credentials:');
  console.log('  sysadmin@recruitai.com  /  SysAdmin@123  (system_admin)');
  console.log('  hr@recruitai.com        /  HRAdmin@123   (hr)');
  console.log('  admin@recruitai.com     /  Admin@123     (hr)');

  process.exit(0);
};

run().catch(err => { console.error('Error:', err.message); process.exit(1); });

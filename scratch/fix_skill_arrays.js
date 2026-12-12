/**
 * One-time migration: split bullet-separated skill strings stored as single
 * array elements into proper individual skill entries.
 *
 * Run from anywhere:
 *   node scratch/fix_skill_arrays.js
 */

const path = require('path');
const serverDir = path.join(__dirname, '..', 'server');

// Load dotenv and mongoose from the server's own node_modules
require(path.join(serverDir, 'node_modules', 'dotenv')).config({ path: path.join(serverDir, '.env') });
const mongoose = require(path.join(serverDir, 'node_modules', 'mongoose'));

function splitSkills(arr) {
  if (!Array.isArray(arr)) return [];
  return arr.flatMap((s) => {
    if (typeof s !== 'string') return [];
    if (s.includes('•')) return s.split('•').map((x) => x.trim()).filter(Boolean);
    if (s.includes(',')) return s.split(',').map((x) => x.trim()).filter(Boolean);
    return s.trim() ? [s.trim()] : [];
  });
}

async function run() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected to MongoDB');

  const Application = mongoose.model('Application', new mongoose.Schema({
    matchedSkills: [String],
    missingSkills: [String],
  }, { strict: false }));

  const dirty = await Application.find({
    $or: [
      { matchedSkills: { $elemMatch: { $regex: '•' } } },
      { missingSkills: { $elemMatch: { $regex: '•' } } },
    ],
  }).lean();

  console.log(`Found ${dirty.length} application(s) with bullet-separated skills`);

  let fixed = 0;
  for (const app of dirty) {
    await Application.findByIdAndUpdate(app._id, {
      matchedSkills: splitSkills(app.matchedSkills),
      missingSkills: splitSkills(app.missingSkills),
    });
    fixed++;
    console.log(`  Fixed ${app._id}`);
  }

  console.log(`Done — fixed ${fixed} record(s)`);
  await mongoose.disconnect();
}

run().catch((err) => { console.error(err); process.exit(1); });

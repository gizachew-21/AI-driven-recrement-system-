/**
 * One-time migration: set companyName = "RecruitAI Solution" on all jobs
 * whose title is NOT "developer" (case-insensitive).
 */
const mongoose = require('mongoose');

const MONGO_URI = 'mongodb://localhost:27017/resume_screening';
const COMPANY   = 'RecruitAI Solution';

async function run() {
  await mongoose.connect(MONGO_URI);
  console.log('Connected to MongoDB');

  const result = await mongoose.connection.collection('jobs').updateMany(
    { title: { $not: /^developer$/i } },
    { $set: { companyName: COMPANY } }
  );

  console.log(`Matched: ${result.matchedCount}, Updated: ${result.modifiedCount}`);

  // Show what we have now
  const jobs = await mongoose.connection.collection('jobs')
    .find({}, { projection: { title: 1, companyName: 1 } })
    .toArray();

  console.log('\nAll jobs after migration:');
  jobs.forEach(j => console.log(`  [${j.companyName || '(none)'}] ${j.title}`));

  await mongoose.disconnect();
  console.log('\nDone.');
}

run().catch(err => { console.error(err); process.exit(1); });

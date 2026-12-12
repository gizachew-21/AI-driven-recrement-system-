const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '../server/.env') });

const Application = require('../server/models/Application');
const Job = require('../server/models/Job');
const User = require('../server/models/User');

async function check() {
  try {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/recruitai');
    console.log('Connected to MongoDB');

    const apps = await Application.find().populate('jobId');
    console.log(`Found ${apps.length} applications`);

    apps.forEach((app, i) => {
      console.log(`App ${i+1}: ID=${app._id}, jobId=${app.jobId ? app.jobId.title : 'NULL'}, jobIdRaw=${app.get('jobId', null, {getters: false})}`);
    });

    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

check();

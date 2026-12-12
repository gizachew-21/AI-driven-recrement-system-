const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '../server/.env') });

const Application = require('../server/models/Application');
const Job = require('../server/models/Job');
const User = require('../server/models/User');
const { updateApplicationStatus } = require('../server/controllers/applicationController');

async function test() {
  try {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/resume_screening');
    console.log('Connected to MongoDB');

    // 1. Let's find or create a candidate user
    let candidate = await User.findOne({ role: 'candidate' });
    if (!candidate) {
      candidate = await User.create({
        name: 'Test Candidate',
        email: 'candidate@test.com',
        password: 'Password@123',
        role: 'candidate'
      });
      console.log('Created test candidate:', candidate.email);
    }

    // 2. Let's find or create an HR user
    let hrUser = await User.findOne({ role: 'hr' });
    if (!hrUser) {
      hrUser = await User.create({
        name: 'HR Manager',
        email: 'hr@recruitai.com',
        password: 'Hr@123',
        role: 'hr'
      });
      console.log('Created test HR user:', hrUser.email);
    }

    // 3. Let's find or create a Job with a specific Company Name
    let job = await Job.findOne();
    if (!job) {
      job = await Job.create({
        title: 'Full Stack Engineer',
        companyName: 'Acme Global Corp',
        description: 'Excellent React and Node.js developer needed.',
        requiredSkills: ['React', 'Node.js', 'TypeScript'],
        createdBy: hrUser._id
      });
      console.log('Created test Job at company:', job.companyName);
    } else {
      // Ensure the job has createdBy and companyName for testing
      job.companyName = job.companyName || 'Dynamic Tech Enterprises';
      job.createdBy = job.createdBy || hrUser._id;
      await job.save();
      console.log('Using job at company:', job.companyName);
    }

    // 4. Find or create an Application
    let app = await Application.findOne({ userId: candidate._id, jobId: job._id });
    if (!app) {
      app = await Application.create({
        userId: candidate._id,
        jobId: job._id,
        matchScore: 85,
        matchedSkills: ['React', 'Node.js'],
        missingSkills: ['TypeScript'],
        status: 'pending'
      });
      console.log('Created test Application with ID:', app._id);
    } else {
      app.status = 'pending';
      await app.save();
      console.log('Using application with ID:', app._id);
    }

    console.log('\n--- Triggers controller updateApplicationStatus with status="shortlisted" ---\n');

    const req = {
      params: { id: app._id.toString() },
      body: { status: 'shortlisted' }
    };

    const res = {
      json: (updatedApp) => {
        console.log('\nController returned Success! Updated status is:', updatedApp.status);
        console.log('Checking database...');
        Application.findById(app._id).then(verifiedApp => {
          console.log('Verified status in DB:', verifiedApp.status);
          mongoose.connection.close();
          console.log('\nTest completed. Connection closed.');
          process.exit(0);
        });
      },
      status: (code) => ({
        json: (err) => {
          console.error(`Controller failed with status code ${code}:`, err);
          mongoose.connection.close();
          process.exit(1);
        }
      })
    };

    // Run the controller function
    await updateApplicationStatus(req, res);

  } catch (err) {
    console.error('Test execution error:', err);
    mongoose.connection.close();
    process.exit(1);
  }
}

test();

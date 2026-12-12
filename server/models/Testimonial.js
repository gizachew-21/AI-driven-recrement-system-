const mongoose = require('mongoose');

const testimonialSchema = new mongoose.Schema({
  candidateName: {
    type: String,
    required: [true, 'Please add a candidate name'],
  },
  jobTitle: {
    type: String,
    required: [true, 'Please add a job title'],
  },
  videoUrl: {
    type: String,
    required: [true, 'Please add a video URL'],
  },
  thumbnailUrl: {
    type: String,
    required: [true, 'Please add a thumbnail URL'],
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('Testimonial', testimonialSchema);

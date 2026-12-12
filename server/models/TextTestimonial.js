const mongoose = require('mongoose');

const textTestimonialSchema = new mongoose.Schema({
  quote: {
    type: String,
    required: [true, 'Please add the testimonial quote'],
  },
  name: {
    type: String,
    required: [true, 'Please add the name'],
  },
  title: {
    type: String,
    required: [true, 'Please add the job title or company'],
  },
  logoText: {
    type: String,
    default: '',
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('TextTestimonial', textTestimonialSchema);

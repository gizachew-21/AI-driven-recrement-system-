const express = require('express');
const router = express.Router();
const Testimonial = require('../models/Testimonial');
const TextTestimonial = require('../models/TextTestimonial');
const TeamMember = require('../models/TeamMember');

// GET /api/testimonials — Public route for landing page
router.get('/', async (req, res) => {
  try {
    const testimonials = await Testimonial.find().sort({ createdAt: -1 });
    res.json(testimonials);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/testimonials/text — Public route for landing page text testimonials
router.get('/text', async (req, res) => {
  try {
    const testimonials = await TextTestimonial.find().sort({ createdAt: -1 });
    res.json(testimonials);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/testimonials/team — Public route for About page team members
router.get('/team', async (req, res) => {
  try {
    const members = await TeamMember.find().sort({ order: 1, createdAt: 1 });
    res.json(members);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;

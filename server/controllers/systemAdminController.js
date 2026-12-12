const User = require('../models/User');
const Job = require('../models/Job');
const Application = require('../models/Application');
const Resume = require('../models/Resume');
const Testimonial = require('../models/Testimonial');
const TextTestimonial = require('../models/TextTestimonial');
const TeamMember = require('../models/TeamMember');
const bcrypt = require('bcryptjs');
const { sendHRApprovalEmail, sendHRRejectionEmail } = require('../utils/emailService');

// GET /api/system-admin/stats
const getPlatformStats = async (req, res) => {
  try {
    const [totalUsers, totalJobs, totalApplications, totalResumes] = await Promise.all([
      User.countDocuments(),
      Job.countDocuments(),
      Application.countDocuments(),
      Resume.countDocuments(),
    ]);

    const usersByRole = await User.aggregate([
      { $group: { _id: '$role', count: { $sum: 1 } } },
    ]);

    const appsByStatus = await Application.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);

    const recentUsers = await User.find()
      .select('-password')
      .sort({ createdAt: -1 })
      .limit(5);

    res.json({
      totalUsers,
      totalJobs,
      totalApplications,
      totalResumes,
      usersByRole,
      appsByStatus,
      recentUsers,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// GET /api/system-admin/users
const getAllUsers = async (req, res) => {
  try {
    const { role, search, page = 1, limit = 20 } = req.query;
    const query = {};
    if (role) query.role = role;
    if (search) query.name = { $regex: search, $options: 'i' };

    const total = await User.countDocuments(query);
    const users = await User.find(query)
      .select('-password')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    res.json({ users, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// POST /api/system-admin/users
const createUser = async (req, res) => {
  try {
    const { name, email, password, role } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }
    const allowedRoles = ['system_admin', 'hr', 'candidate'];
    if (!allowedRoles.includes(role)) {
      return res.status(400).json({ message: 'Invalid role' });
    }
    const existing = await User.findOne({ email });
    if (existing) return res.status(400).json({ message: 'Email already registered' });

    const user = await User.create({ name, email, password, role });
    res.status(201).json({
      user: { id: user._id, name: user.name, email: user.email, role: user.role, isActive: user.isActive },
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// PUT /api/system-admin/users/:id
const updateUser = async (req, res) => {
  try {
    const { role, isActive, name, pendingHR } = req.body;
    if (req.params.id === req.user._id.toString() && isActive === false) {
      return res.status(400).json({ message: 'You cannot deactivate your own account' });
    }
    const updates = {};
    if (role !== undefined) updates.role = role;
    if (isActive !== undefined) updates.isActive = isActive;
    if (name !== undefined) updates.name = name;
    if (pendingHR !== undefined) updates.pendingHR = pendingHR;

    const user = await User.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    }).select('-password');

    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json({ user });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// DELETE /api/system-admin/users/:id
const deleteUser = async (req, res) => {
  try {
    if (req.params.id === req.user._id.toString()) {
      return res.status(400).json({ message: 'You cannot delete your own account' });
    }
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    // Cascade-delete all data owned by this user so no orphan records remain
    await Promise.all([
      Application.deleteMany({ userId: req.params.id }),
      Resume.deleteMany({ userId: req.params.id }),
    ]);

    res.json({ message: 'User deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ── Testimonials CRUD ──────────────────────────────────────────────────────

const getAIStatus = async (req, res) => {
  try {
    const status = require('../utils/aiMonitor').getStatus();
    res.json(status);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

const refreshAIStatus = async (req, res) => {
  try {
    const status = await require('../utils/aiMonitor').forceCheck();
    res.json(status);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

const getAllTestimonials = async (req, res) => {
  try {
    const testimonials = await Testimonial.find().sort({ createdAt: -1 });
    res.json(testimonials);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

const createTestimonial = async (req, res) => {
  try {
    const body = { ...req.body };

    // Prefer uploaded files over URL text fields
    if (req.files?.videoFile?.[0]) {
      body.videoUrl = `/uploads/testimonials/${req.files.videoFile[0].filename}`;
    }
    if (req.files?.thumbnailFile?.[0]) {
      body.thumbnailUrl = `/uploads/testimonials/${req.files.thumbnailFile[0].filename}`;
    }

    if (!body.videoUrl)     return res.status(400).json({ message: 'A video URL or video file is required' });
    if (!body.thumbnailUrl) return res.status(400).json({ message: 'A thumbnail URL or image file is required' });

    const testimonial = await Testimonial.create(body);
    res.status(201).json(testimonial);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

const updateTestimonial = async (req, res) => {
  try {
    const updates = { ...req.body };

    // Prefer uploaded files over URL text fields
    if (req.files?.videoFile?.[0]) {
      updates.videoUrl = `/uploads/testimonials/${req.files.videoFile[0].filename}`;
    }
    if (req.files?.thumbnailFile?.[0]) {
      updates.thumbnailUrl = `/uploads/testimonials/${req.files.thumbnailFile[0].filename}`;
    }

    const testimonial = await Testimonial.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });
    if (!testimonial) return res.status(404).json({ message: 'Testimonial not found' });
    res.json(testimonial);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

const deleteTestimonial = async (req, res) => {
  try {
    const testimonial = await Testimonial.findByIdAndDelete(req.params.id);
    if (!testimonial) return res.status(404).json({ message: 'Testimonial not found' });
    res.json({ message: 'Testimonial deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ── Text Testimonials CRUD ──────────────────────────────────────────────────

const getAllTextTestimonials = async (req, res) => {
  try {
    const testimonials = await TextTestimonial.find().sort({ createdAt: -1 });
    res.json(testimonials);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

const createTextTestimonial = async (req, res) => {
  try {
    const testimonial = await TextTestimonial.create(req.body);
    res.status(201).json(testimonial);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

const updateTextTestimonial = async (req, res) => {
  try {
    const testimonial = await TextTestimonial.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!testimonial) return res.status(404).json({ message: 'Testimonial not found' });
    res.json(testimonial);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

const deleteTextTestimonial = async (req, res) => {
  try {
    const testimonial = await TextTestimonial.findByIdAndDelete(req.params.id);
    if (!testimonial) return res.status(404).json({ message: 'Testimonial not found' });
    res.json({ message: 'Testimonial deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ── Team Members CRUD ──────────────────────────────────────────────────────

const getAllTeamMembers = async (req, res) => {
  try {
    const members = await TeamMember.find().sort({ order: 1, createdAt: 1 });
    res.json(members);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

const createTeamMember = async (req, res) => {
  try {
    const { initials, role, focus, gradient, order } = req.body;
    if (!initials || !role || !focus) {
      return res.status(400).json({ message: 'initials, role, and focus are required' });
    }
    // focus may arrive as a JSON string from form submissions
    const focusArr = Array.isArray(focus)
      ? focus
      : typeof focus === 'string'
        ? JSON.parse(focus)
        : [];

    // Handle uploaded photo
    const photoUrl = req.file ? `/uploads/team/${req.file.filename}` : '';

    const member = await TeamMember.create({ initials, role, focus: focusArr, gradient, order, photoUrl });
    res.status(201).json(member);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

const updateTeamMember = async (req, res) => {
  try {
    const updates = { ...req.body };
    if (updates.focus && !Array.isArray(updates.focus)) {
      updates.focus = JSON.parse(updates.focus);
    }
    // Handle uploaded photo — only overwrite if a new file was provided
    if (req.file) {
      updates.photoUrl = `/uploads/team/${req.file.filename}`;
    }
    // Allow explicit clearing of photo via clearPhoto flag
    if (req.body.clearPhoto === 'true') {
      updates.photoUrl = '';
    }
    const member = await TeamMember.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });
    if (!member) return res.status(404).json({ message: 'Team member not found' });
    res.json(member);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

const deleteTeamMember = async (req, res) => {
  try {
    const member = await TeamMember.findByIdAndDelete(req.params.id);
    if (!member) return res.status(404).json({ message: 'Team member not found' });
    res.json({ message: 'Team member deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// GET /api/system-admin/pending-hr
// Returns HR users who have not yet been approved
async function getPendingHRRequests(req, res) {
  try {
    const pending = await User.find({ role: 'hr', isApproved: false }).select('-password');
    res.json(pending);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

// PUT /api/system-admin/approve-hr/:id
const approveHR = async (req, res) => {
  try {
    const user = await User.findOneAndUpdate(
      { _id: req.params.id, role: 'hr' },
      { isApproved: true, isActive: true },
      { new: true }
    ).select('-password');
    if (!user) return res.status(404).json({ message: 'HR user not found' });

    // Send approval notification email (non-blocking — don't fail the request if email fails)
    sendHRApprovalEmail({ name: user.name, email: user.email }).catch((err) =>
      console.error('Failed to send HR approval email:', err.message)
    );

    res.json({ message: `${user.name} has been approved.`, user });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// DELETE /api/system-admin/reject-hr/:id
const rejectHR = async (req, res) => {
  try {
    const user = await User.findOneAndDelete({ _id: req.params.id, role: 'hr', isApproved: false });
    if (!user) return res.status(404).json({ message: 'Pending HR user not found' });

    // Send rejection notification email (non-blocking)
    sendHRRejectionEmail({ name: user.name, email: user.email }).catch((err) =>
      console.error('Failed to send HR rejection email:', err.message)
    );

    res.json({ message: `${user.name}'s registration has been rejected and removed.` });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

module.exports = {
  getPlatformStats,
  getAllUsers,
  createUser,
  updateUser,
  deleteUser,
  getAllTestimonials,
  createTestimonial,
  updateTestimonial,
  deleteTestimonial,
  getAllTextTestimonials,
  createTextTestimonial,
  updateTextTestimonial,
  deleteTextTestimonial,
  getAllTeamMembers,
  createTeamMember,
  updateTeamMember,
  deleteTeamMember,
  getPendingHRRequests,
  approveHR,
  rejectHR,
  getAIStatus,
  refreshAIStatus,
};

// routes/systemAdmin.js
const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const {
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
} = require('../controllers/systemAdminController');
const { protect, authorize } = require('../middleware/auth');

// Multer setup for testimonial file uploads
const testimonialStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const dir = path.join(__dirname, '../uploads/testimonials');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`);
  },
});

const testimonialUpload = multer({
  storage: testimonialStorage,
  limits: { fileSize: 200 * 1024 * 1024 }, // 200 MB for video
  fileFilter: (_req, file, cb) => {
    const allowed = /\.(jpe?g|png|gif|webp|mp4|webm|ogg|mov|avi)$/i;
    if (allowed.test(path.extname(file.originalname))) cb(null, true);
    else cb(new Error(`Unsupported file type: ${file.originalname}`));
  },
}).fields([
  { name: 'videoFile', maxCount: 1 },
  { name: 'thumbnailFile', maxCount: 1 },
]);

// Multer setup for team member photo uploads
const teamPhotoStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const dir = path.join(__dirname, '../uploads/team');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `team-${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`);
  },
});

const teamPhotoUpload = multer({
  storage: teamPhotoStorage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  fileFilter: (_req, file, cb) => {
    const allowed = /\.(jpe?g|png|gif|webp)$/i;
    if (allowed.test(path.extname(file.originalname))) cb(null, true);
    else cb(new Error(`Only image files are allowed (JPG, PNG, GIF, WebP)`));
  },
}).single('photoFile');

// All routes require system_admin role
router.use(protect, authorize('system_admin'));

router.get('/stats', getPlatformStats);
router.get('/users', getAllUsers);
router.post('/users', createUser);
router.put('/users/:id', updateUser);
router.delete('/users/:id', deleteUser);

router.get('/testimonials', getAllTestimonials);
router.post('/testimonials', testimonialUpload, createTestimonial);
router.put('/testimonials/:id', testimonialUpload, updateTestimonial);
router.delete('/testimonials/:id', deleteTestimonial);

router.get('/text-testimonials', getAllTextTestimonials);
router.post('/text-testimonials', createTextTestimonial);
router.put('/text-testimonials/:id', updateTextTestimonial);
router.delete('/text-testimonials/:id', deleteTextTestimonial);

router.get('/team-members', getAllTeamMembers);
router.post('/team-members', teamPhotoUpload, createTeamMember);
router.put('/team-members/:id', teamPhotoUpload, updateTeamMember);
router.get('/pending-hr', getPendingHRRequests);
router.put('/approve-hr/:id', approveHR);
router.delete('/reject-hr/:id', rejectHR);
router.get('/ai-status', getAIStatus);
router.post('/ai-status/refresh', refreshAIStatus);

module.exports = router;

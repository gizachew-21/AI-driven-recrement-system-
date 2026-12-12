const express = require('express');
const router  = express.Router();
const multer  = require('multer');
const path    = require('path');
const fs      = require('fs');

const {
  applyToJob,
  getApplications,
  getApplicationsByJob,
  updateApplicationStatus,
  getRecommendations,
  recalculateScore,
  recalculateAll,
  getCVSnapshot,
  aiMatch,
  downloadApplicationCV,
} = require('../controllers/applicationController');
const { protect, authorize } = require('../middleware/auth');

// ── Multer config for per-application CV uploads ──────────────────────────────
// Files land in server/uploads/applications/ to keep them separate from
// profile resumes stored in server/uploads/.
const appUploadDir = path.join(__dirname, '../uploads/applications');
if (!fs.existsSync(appUploadDir)) fs.mkdirSync(appUploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, appUploadDir),
  filename: (req, file, cb) => {
    // Use only userId + timestamp — req.body is not reliably populated yet
    // during the filename callback when fields arrive in multipart streams.
    // The jobId association is stored on the Application document instead.
    const ext = path.extname(file.originalname);
    cb(null, `app-${req.user._id}-${Date.now()}${ext}`);
  },
});

const fileFilter = (_req, file, cb) => {
  const allowed = [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ];
  allowed.includes(file.mimetype)
    ? cb(null, true)
    : cb(new Error('Only PDF and DOCX files are allowed'), false);
};

const uploadCV = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
});

// ── Routes ────────────────────────────────────────────────────────────────────

// Apply to a job — requires a CV file upload (multipart/form-data, field: "cv")
router.post(
  '/apply',
  protect,
  authorize('candidate'),
  uploadCV.single('cv'),
  applyToJob,
);

router.get('/',                          protect,                                          getApplications);
router.get('/recommendations',           protect, authorize('candidate'),                  getRecommendations);
router.post('/recalculate-all',          protect, authorize('candidate'),                  recalculateAll);
router.get('/job/:jobId',                protect, authorize('hr', 'system_admin', 'admin'), getApplicationsByJob);
router.get('/cv-snapshot/:userId/:jobId', protect, authorize('hr', 'system_admin', 'admin'), getCVSnapshot);
router.put('/:id/status',                protect, authorize('hr', 'system_admin', 'admin'), updateApplicationStatus);
router.get('/:id/cv',                    protect, authorize('hr', 'system_admin', 'admin'), downloadApplicationCV);
router.post('/:id/recalculate',          protect,                                          recalculateScore);
router.post('/ai-match',                 protect, authorize('hr', 'system_admin', 'admin'), aiMatch);

module.exports = router;

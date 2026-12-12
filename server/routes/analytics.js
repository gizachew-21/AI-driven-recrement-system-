const express = require('express');
const router = express.Router();
const { getSkillGapForJob, getEvaluation, getPublicRecentMatches } = require('../controllers/analyticsController');
const { protect, authorize } = require('../middleware/auth');

router.get('/skill-gap/:jobId', protect, authorize('candidate'), getSkillGapForJob);
router.get('/evaluation', protect, authorize('hr', 'system_admin'), getEvaluation);
router.get('/public/recent-matches', getPublicRecentMatches);

module.exports = router;

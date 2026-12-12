const express = require('express');
const router = express.Router();
const {
  createJob,
  getJobs,
  getJobById,
  updateJob,
  deleteJob,
  getRecommendations,
  toggleSaveJob,
  getSavedJobs,
  backfillJobSkills,
} = require('../controllers/jobController');
const { protect, authorize, protectOptional } = require('../middleware/auth');
const { sameCompany } = require('../middleware/rbacMiddleware');

router.get('/', protectOptional, getJobs);

// Must be defined before /:id so Express doesn't treat "recommendations" as an ID
router.get('/recommendations', protect, authorize('candidate'), getRecommendations);
router.get('/saved', protect, authorize('candidate'), getSavedJobs);
router.post('/:id/save', protect, authorize('candidate'), toggleSaveJob);

// One-time migration: backfill requiredSkills for jobs that have none
router.post('/backfill-skills', protect, authorize('hr', 'system_admin'), backfillJobSkills);

router.get('/:id', protectOptional, getJobById);
router.post('/', protect, authorize('hr', 'system_admin'), createJob);
router.put('/:id', protect, authorize('hr', 'system_admin'), sameCompany, updateJob);
router.delete('/:id', protect, authorize('hr', 'system_admin'), sameCompany, deleteJob);

module.exports = router;

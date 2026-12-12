// rbacMiddleware.js – enforce tenant isolation
const Job = require('../models/Job');

/**
 * Ensure that the authenticated user belongs to the same company as the target job.
 * For HR roles only. System admins bypass.
 */
const sameCompany = async (req, res, next) => {
  // System admin can skip
  if (req.user && req.user.role === 'system_admin') return next();
  const jobId = req.params.id;
  if (!jobId) return next();
  try {
    const job = await Job.findById(jobId).select('companyName');
    if (!job) return res.status(404).json({ message: 'Job not found' });
    if (job.companyName !== req.user.companyName) {
      return res.status(403).json({ message: 'Access to this job is forbidden for your company' });
    }
    next();
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

module.exports = { sameCompany };

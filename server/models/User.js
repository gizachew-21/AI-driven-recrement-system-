const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    password: { type: String, required: true, minlength: 6 },
    role: {
      type: String,
      enum: ['candidate', 'hr', 'system_admin'],
      default: 'candidate',
    },
    pendingHR: { type: Boolean, default: false },
    isApproved: { type: Boolean, default: true }, // false for HR until system_admin approves
    isActive: { type: Boolean, default: true },
    companyName: { type: String, trim: true, default: '' },
    // ── Candidate eligibility fields ──────────────────────────────────────
    dateOfBirth:    { type: Date,   default: null }, // for age-based criteria
    graduationYear: { type: Number, default: null }, // for graduation-year criteria
    educationLevel: {                                // for education-level criteria
      type: String,
      enum: ['none', 'certificate', 'diploma', 'degree', 'masters', 'phd'],
      default: 'none',
    },
    savedJobs:      [{ type: mongoose.Schema.Types.ObjectId, ref: 'Job' }],
    // ── Password reset OTP ────────────────────────────────────────────────
    resetOTP:       { type: String,  default: null },
    resetOTPExpiry: { type: Date,    default: null },
  },
  { timestamps: true }
);

// Hash password before saving
userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 12);
});

// Compare password helper
userSchema.methods.comparePassword = function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', userSchema);

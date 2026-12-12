const mongoose = require('mongoose');

const teamMemberSchema = new mongoose.Schema({
  initials: {
    type: String,
    required: [true, 'Please add initials (e.g. CA)'],
    maxlength: 3,
    trim: true,
  },
  role: {
    type: String,
    required: [true, 'Please add a role title'],
    trim: true,
  },
  focus: {
    type: [String],
    required: [true, 'Please add at least one focus area'],
    validate: {
      validator: (arr) => arr.length > 0,
      message: 'At least one focus area is required',
    },
  },
  photoUrl: {
    type: String,
    default: '',
  },
  gradient: {
    type: String,
    default: 'from-indigo-500 via-purple-500 to-violet-600',
  },
  order: {
    type: Number,
    default: 0,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('TeamMember', teamMemberSchema);

const jwt = require('jsonwebtoken');
const User = require('../models/User');

const generateToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '7d' });

// POST /api/auth/register
const register = async (req, res) => {
  try {
    const { name, email, password, role, companyName } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }

    const existing = await User.findOne({ email });
    if (existing) return res.status(400).json({ message: 'Email already registered' });

    // Public registration: candidates get immediate access; HR accounts require admin approval
    let userRole = 'candidate';
    let isApproved = true;
    if (role && role === 'hr') {
      userRole = 'hr';
      isApproved = false; // must be approved by system_admin before accessing the platform
    }

    const user = await User.create({
      name,
      email,
      password,
      role: userRole,
      isApproved,
      companyName: userRole === 'hr' ? (companyName || '').trim() : '',
    });

    // HR accounts are created but not yet approved — don't issue a token
    if (userRole === 'hr') {
      return res.status(201).json({
        pending: true,
        message: 'Your corporate account is pending System Admin approval. You will be able to log in once approved.',
      });
    }

    const token = generateToken(user._id);

    res.status(201).json({
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role, companyName: user.companyName },
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// POST /api/auth/login
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const user = await User.findOne({ email });
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    if (!user.isActive) {
      return res.status(403).json({ message: 'Your account has been deactivated. Contact the system administrator.' });
    }

    if (user.role === 'hr' && !user.isApproved) {
      return res.status(403).json({ message: 'Your corporate account is pending System Admin approval.' });
    }

    const token = generateToken(user._id);
    res.json({
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role, companyName: user.companyName, isApproved: user.isApproved },
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// GET /api/auth/me
const getMe = async (req, res) => {
  res.json({
    user: {
      id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role,
      companyName: req.user.companyName,
      isApproved: req.user.isApproved,
      dateOfBirth: req.user.dateOfBirth,
      graduationYear: req.user.graduationYear,
      educationLevel: req.user.educationLevel,
    },
  });
};

// PUT /api/auth/profile  — update own name / password / eligibility fields
const updateProfile = async (req, res) => {
  try {
    const { name, currentPassword, newPassword, dateOfBirth, graduationYear, educationLevel, companyName } = req.body;
    const user = await require('../models/User').findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (name) user.name = name.trim();

    // Eligibility fields — candidates only
    if (user.role === 'candidate') {
      if (dateOfBirth !== undefined) {
        user.dateOfBirth = dateOfBirth ? new Date(dateOfBirth) : null;
      }
      if (graduationYear !== undefined) {
        const yr = Number(graduationYear);
        user.graduationYear = (!graduationYear || isNaN(yr)) ? null : yr;
      }
      if (educationLevel !== undefined) {
        const validLevels = ['none', 'certificate', 'diploma', 'degree', 'masters', 'phd'];
        user.educationLevel = validLevels.includes(educationLevel) ? educationLevel : 'none';
      }
    }

    // Company name — HR only
    if (user.role === 'hr') {
      if (companyName !== undefined) {
        user.companyName = companyName.trim();
      }
    }

    if (newPassword) {
      if (!currentPassword) return res.status(400).json({ message: 'Current password is required' });
      const match = await user.comparePassword(currentPassword);
      if (!match) return res.status(401).json({ message: 'Current password is incorrect' });
      if (newPassword.length < 6) return res.status(400).json({ message: 'New password must be at least 6 characters' });
      user.password = newPassword;
    }

    await user.save();
    res.json({
      user: {
        id: user._id, name: user.name, email: user.email, role: user.role,
        companyName: user.companyName,
        dateOfBirth: user.dateOfBirth, graduationYear: user.graduationYear,
        educationLevel: user.educationLevel,
      },
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

module.exports = { register, login, getMe, updateProfile };

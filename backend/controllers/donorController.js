const DonorProfile = require('../models/DonorProfile');
const User = require('../models/User');

// Helper to format donor record while protecting sensitive location and contact data
const formatDonorOutput = (profile, user = null, { includePreciseLocation = false, includeContact = false } = {}) => {
  const donorObj = profile.toObject ? profile.toObject() : profile;
  const uid = donorObj.user ? (donorObj.user._id || donorObj.user).toString() : '';
  const email = (user && user.email) || (donorObj.user && donorObj.user.email) || '';

  const sanitized = {
    _id: donorObj._id,
    user: uid,
    uid,
    id: donorObj._id.toString(),
    role: 'donor',
    bloodGroup: donorObj.bloodGroup,
    city: donorObj.city,
    available: donorObj.available,
    verified: donorObj.verified,
    age: donorObj.age,
    gender: donorObj.gender,
    lastDonationDate: donorObj.lastDonationDate,
    eligibility: donorObj.eligibility,
    donationCount: donorObj.donationCount,
    createdAt: donorObj.createdAt,
    updatedAt: donorObj.updatedAt,
  };

  if (includeContact) {
    sanitized.name = donorObj.name;
    sanitized.phone = donorObj.phone;
    sanitized.email = email;
  }

  if (includePreciseLocation) {
    sanitized.address = donorObj.address;
    sanitized.latitude = donorObj.latitude;
    sanitized.longitude = donorObj.longitude;
  }

  return sanitized;
};

// @desc    Get donor profile by user id (or current logged in donor)
// @route   GET /api/donors/profile/:id?
const getProfile = async (req, res, next) => {
  try {
    const targetUserId = req.params.id || req.user._id;
    const isOwner = req.user._id.toString() === targetUserId.toString();
    const isAdmin = req.user.role === 'admin';
    const isHospital = req.user.role === 'hospital';

    const profile = await DonorProfile.findOne({ user: targetUserId }).populate('user', 'email isActive isReported');
    if (!profile) {
      return res.status(404).json({
        success: false,
        message: 'Donor profile not found.',
      });
    }

    const formatted = formatDonorOutput(profile, null, {
      includePreciseLocation: isOwner || isAdmin,
      includeContact: isOwner || isAdmin || isHospital,
    });

    res.status(200).json({
      success: true,
      data: formatted,
      ...formatted,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Update donor profile
// @route   PUT /api/donors/profile/:id?
const updateProfile = async (req, res, next) => {
  try {
    const targetUserId = req.params.id || req.user._id;

    // Authorization check: non-admins can only update their own profile
    if (req.user.role !== 'admin' && req.user._id.toString() !== targetUserId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to update this profile.',
      });
    }

    const allowedFields = [
      'name',
      'fullName',
      'bloodGroup',
      'phone',
      'city',
      'address',
      'latitude',
      'longitude',
      'available',
      'age',
      'gender',
      'lastDonationDate',
      'eligibility',
    ];

    const updates = {};
    for (const key of allowedFields) {
      if (req.body[key] !== undefined) {
        if (key === 'fullName') updates.name = req.body[key];
        else updates[key] = req.body[key];
      }
    }

    if (updates.phone !== undefined) {
      const raw = String(updates.phone || '').trim();
      const afterCode = raw.replace(/^\+91\s*/, '');
      const digitsOnly = afterCode.replace(/\D/g, '');
      if (/\D/.test(afterCode.replace(/[\s\-]/g, '')) || digitsOnly.length !== 10 || !/^[6-9]/.test(digitsOnly)) {
        return res.status(400).json({
          success: false,
          message: 'Please enter a valid 10-digit Indian phone number starting with 6, 7, 8, or 9.',
        });
      }
      updates.phone = `+91 ${digitsOnly}`;
    }

    if (updates.latitude !== undefined || updates.longitude !== undefined) {
      const { validateCoordinates } = require('../middleware/validation');
      const coordCheck = validateCoordinates(updates.latitude, updates.longitude);
      if (!coordCheck.valid) {
        return res.status(400).json({
          success: false,
          message: coordCheck.error,
        });
      }
      if (coordCheck.latitude !== undefined) updates.latitude = coordCheck.latitude;
      if (coordCheck.longitude !== undefined) updates.longitude = coordCheck.longitude;
    }

    let profile = await DonorProfile.findOne({ user: targetUserId });
    if (!profile) {
      // Auto-create if not exists yet
      profile = new DonorProfile({
        user: targetUserId,
        name: req.body.name || 'Anonymous Donor',
        bloodGroup: req.body.bloodGroup || 'O+',
        phone: req.body.phone || '',
        city: req.body.city || 'Bengaluru',
      });
    }

    Object.assign(profile, updates);
    await profile.save();

    const populated = await DonorProfile.findById(profile._id).populate('user', 'email');

    const formatted = formatDonorOutput(populated, null, {
      includePreciseLocation: true,
      includeContact: true,
    });

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      data: formatted,
      ...formatted,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Set donor availability
// @route   PATCH /api/donors/availability
const setAvailability = async (req, res, next) => {
  try {
    const { available } = req.body;
    if (available === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Availability boolean flag is required.',
      });
    }

    const profile = await DonorProfile.findOne({ user: req.user._id });
    if (!profile) {
      return res.status(404).json({
        success: false,
        message: 'Donor profile not found.',
      });
    }

    profile.available = Boolean(available);
    await profile.save();

    const formattedAvail = formatDonorOutput(profile, null, {
      includePreciseLocation: true,
      includeContact: true,
    });

    res.status(200).json({
      success: true,
      message: `Availability updated to ${profile.available ? 'available' : 'unavailable'}.`,
      available: profile.available,
      data: formattedAvail,
      ...formattedAvail,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    List donor profiles with search and filters
// @route   GET /api/donors
const listDonors = async (req, res, next) => {
  try {
    const { bloodGroup, availableOnly, verifiedOnly, search, city } = req.query;

    const query = {};

    if (bloodGroup) {
      query.bloodGroup = bloodGroup;
    }
    if (availableOnly === 'true' || availableOnly === true) {
      query.available = true;
    }
    if (verifiedOnly === 'true' || verifiedOnly === true) {
      query.verified = true;
    }
    if (city) {
      query.city = { $regex: city, $options: 'i' };
    }

    let donors = await DonorProfile.find(query).populate('user', 'email isActive isReported');

    // Filter out inactive or reported users
    donors = donors.filter((d) => d.user && d.user.isActive && !d.user.isReported);

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      donors = donors.filter(
        (d) =>
          (d.name || '').toLowerCase().includes(q) ||
          (d.city || '').toLowerCase().includes(q) ||
          (d.bloodGroup || '').toLowerCase().includes(q)
      );
    }

    const canViewContacts = Boolean(
      req.user && (req.user.role === 'admin' || req.user.role === 'hospital')
    );

    const formatted = donors.map((d) =>
      formatDonorOutput(d, null, {
        includePreciseLocation: false,
        includeContact: canViewContacts,
      })
    );

    res.status(200).json({
      success: true,
      count: formatted.length,
      data: formatted,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getProfile,
  updateProfile,
  setAvailability,
  listDonors,
};

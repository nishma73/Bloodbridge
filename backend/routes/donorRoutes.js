const express = require('express');
const router = express.Router();
const {
  getProfile,
  updateProfile,
  setAvailability,
  listDonors,
} = require('../controllers/donorController');
const { verifyToken, optionalAuth } = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/rbac');

// Public summary list of donors (redacts private location/contact info unless authorized)
router.get('/', optionalAuth, listDonors);

// Protected profile routes
router.get('/profile', verifyToken, getProfile);
router.get('/profile/:id', verifyToken, getProfile);
router.put('/profile', verifyToken, updateProfile);
router.put('/profile/:id', verifyToken, updateProfile);
router.patch('/availability', verifyToken, authorizeRoles('donor', 'admin'), setAvailability);

module.exports = router;

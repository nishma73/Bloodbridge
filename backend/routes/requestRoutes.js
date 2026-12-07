const express = require('express');
const router = express.Router();
const {
  checkDuplicateRequest,
  createRequest,
  listHospitalRequests,
  listOpenRequests,
  getRequestById,
  updateRequest,
  deleteRequest,
  getMatchingDonorsForRequest,
  applyToRequest,
  getRequestHistory,
} = require('../controllers/requestController');
const { verifyToken, optionalAuth } = require('../middleware/auth');
const { authorizeRoles, requireVerifiedHospital } = require('../middleware/rbac');
const { bloodRequestValidation } = require('../middleware/validation');

// Open active requests (redacted unless authenticated)
router.get('/open', optionalAuth, listOpenRequests);

// Hospital-specific requests
router.get('/hospital', verifyToken, authorizeRoles('hospital', 'admin'), listHospitalRequests);
router.get('/hospital/:hospitalId', verifyToken, authorizeRoles('hospital', 'admin'), listHospitalRequests);

// Duplicate detection pre-check
router.post('/check-duplicate', verifyToken, authorizeRoles('hospital', 'admin'), requireVerifiedHospital, checkDuplicateRequest);

// Request audit history and matching (specific sub-routes before general /:id)
router.get('/:id/history', verifyToken, authorizeRoles('hospital', 'admin'), getRequestHistory);
router.get('/:id/matching-donors', verifyToken, authorizeRoles('hospital', 'admin'), requireVerifiedHospital, getMatchingDonorsForRequest);

// Donor self-apply to an open request
router.post('/:id/apply', verifyToken, authorizeRoles('donor'), applyToRequest);

// Specific request details
router.get('/:id', verifyToken, getRequestById);

// Create, update, delete
router.post('/', verifyToken, authorizeRoles('hospital', 'admin'), requireVerifiedHospital, bloodRequestValidation, createRequest);
router.put('/:id', verifyToken, authorizeRoles('hospital', 'admin'), updateRequest);
router.delete('/:id', verifyToken, authorizeRoles('hospital', 'admin'), deleteRequest);

module.exports = router;

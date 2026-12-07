const BloodRequest = require('../models/BloodRequest');
const DonationResponse = require('../models/DonationResponse');
const HospitalProfile = require('../models/HospitalProfile');
const DonorProfile = require('../models/DonorProfile');
const { findMatchingDonors } = require('../services/matchingService');
const { getCompatibleDonorGroups } = require('../utils/bloodCompatibility');
const { notifyHospitalOfDonorApplication } = require('../services/notificationService');
const {
  ACTIVE_REQUEST_STATUSES,
  TERMINAL_REQUEST_STATUSES,
  expireOverdueRequests,
  isRequestPastDeadline,
} = require('../services/expiryService');
const { findDuplicateRequests } = require('../services/duplicateDetectionService');
const { getHistoryForRequest, recordRequestHistory } = require('../services/historyService');

const formatRequestOutput = (reqDoc, { redactSensitive = false } = {}) => {
  const obj = reqDoc.toObject ? reqDoc.toObject() : reqDoc;
  const hospitalId = obj.hospital ? (obj.hospital._id || obj.hospital).toString() : '';

  const formatted = {
    ...obj,
    id: obj._id.toString(),
    hospitalId,
  };

  if (redactSensitive) {
    delete formatted.patientName;
    delete formatted.contactPhone;
    delete formatted.notes;
    delete formatted.address;
  }

  return formatted;
};

const parseUtcDate = (rawValue) => {
  if (rawValue === undefined || rawValue === null || rawValue === '') return null;
  const parsed = new Date(rawValue);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

// @desc    Pre-check for likely duplicate active blood requests
// @route   POST /api/requests/check-duplicate
const checkDuplicateRequest = async (req, res, next) => {
  try {
    const { bloodGroup, city, latitude, longitude, requiredBy } = req.body;
    const hospitalUserId = req.user._id;
    const hospitalProfile = await HospitalProfile.findOne({ user: hospitalUserId });

    const resolvedCity = city || (hospitalProfile && hospitalProfile.city) || 'Bengaluru';
    const resolvedLat =
      latitude !== undefined && latitude !== null && latitude !== '' && !Number.isNaN(Number(latitude))
        ? Number(latitude)
        : hospitalProfile && typeof hospitalProfile.latitude === 'number'
          ? hospitalProfile.latitude
          : 12.9716;
    const resolvedLon =
      longitude !== undefined && longitude !== null && longitude !== '' && !Number.isNaN(Number(longitude))
        ? Number(longitude)
        : hospitalProfile && typeof hospitalProfile.longitude === 'number'
          ? hospitalProfile.longitude
          : 77.5946;

    const duplicates = await findDuplicateRequests({
      hospitalId: hospitalUserId,
      bloodGroup,
      city: resolvedCity,
      latitude: resolvedLat,
      longitude: resolvedLon,
      requiredBy: parseUtcDate(requiredBy),
    });

    res.status(200).json({
      success: true,
      hasDuplicates: duplicates.length > 0,
      duplicates: duplicates.map((d) => formatRequestOutput(d)),
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Create a new blood request
// @route   POST /api/requests
const createRequest = async (req, res, next) => {
  try {
    const {
      bloodGroup,
      units,
      urgency = 'urgent',
      city,
      address,
      latitude,
      longitude,
      radiusKm = 25,
      notes = '',
      requiredBy,
      patientName = 'Emergency Patient',
      contactPhone,
      hospitalName,
      confirmDuplicate = false,
      forceCreate = false,
      duplicateOverrideReason = '',
    } = req.body;

    const hospitalUserId = req.user._id;

    // Validate requiredBy UTC timestamp if provided
    let parsedRequiredBy = null;
    if (requiredBy !== undefined && requiredBy !== null && requiredBy !== '') {
      parsedRequiredBy = parseUtcDate(requiredBy);
      if (!parsedRequiredBy) {
        return res.status(400).json({
          success: false,
          message: 'Required-by date/time is invalid.',
        });
      }
      if (parsedRequiredBy.getTime() <= Date.now()) {
        return res.status(400).json({
          success: false,
          message: 'Required-by date/time must be in the future.',
        });
      }
    }

    // Get hospital profile details
    const hospitalProfile = await HospitalProfile.findOne({ user: hospitalUserId });
    const resolvedHospitalName =
      hospitalName || (hospitalProfile && hospitalProfile.hospitalName) || 'General Hospital';
    const resolvedCity =
      city || (hospitalProfile && hospitalProfile.city) || 'Bengaluru';
    const resolvedLat =
      latitude !== undefined && latitude !== null && latitude !== '' && !Number.isNaN(Number(latitude))
        ? Number(latitude)
        : hospitalProfile && typeof hospitalProfile.latitude === 'number'
          ? hospitalProfile.latitude
          : 12.9716;
    const resolvedLon =
      longitude !== undefined && longitude !== null && longitude !== '' && !Number.isNaN(Number(longitude))
        ? Number(longitude)
        : hospitalProfile && typeof hospitalProfile.longitude === 'number'
          ? hospitalProfile.longitude
          : 77.5946;
    const resolvedPhone =
      contactPhone || (hospitalProfile && hospitalProfile.phone) || '';

    // Server-side duplicate blood request detection
    const shouldBypassDuplicate = Boolean(confirmDuplicate || forceCreate);
    const duplicates = await findDuplicateRequests({
      hospitalId: hospitalUserId,
      bloodGroup,
      city: resolvedCity,
      latitude: resolvedLat,
      longitude: resolvedLon,
      requiredBy: parsedRequiredBy,
    });

    if (!shouldBypassDuplicate && duplicates.length > 0) {
      return res.status(409).json({
        success: false,
        code: 'DUPLICATE_REQUEST_WARNING',
        requiresConfirmation: true,
        message: `Your hospital already has ${duplicates.length} similar active ${bloodGroup} request(s) near ${resolvedCity}. Review existing request details or confirm to create a separate request.`,
        duplicates: duplicates.map((d) => formatRequestOutput(d)),
      });
    }

    const newRequest = await BloodRequest.create({
      hospital: hospitalUserId,
      hospitalName: resolvedHospitalName,
      patientName: patientName.trim(),
      bloodGroup,
      units: Number(units) || 1,
      urgency,
      city: resolvedCity.trim(),
      address: (address || (hospitalProfile && hospitalProfile.address) || '').trim(),
      contactPhone: resolvedPhone,
      latitude: resolvedLat,
      longitude: resolvedLon,
      radiusKm: Number(radiusKm) || 25,
      notes: notes.trim(),
      requiredBy: parsedRequiredBy,
      status: 'pending',
    });

    await recordRequestHistory({
      requestId: newRequest._id,
      previousStatus: null,
      newStatus: 'pending',
      action: 'REQUEST_CREATED',
      user: req.user,
      performedByName: resolvedHospitalName,
      reason: shouldBypassDuplicate && duplicates.length > 0
        ? duplicateOverrideReason ||
          `Confirmed creation alongside ${duplicates.length} existing active ${bloodGroup} request(s).`
        : `Blood request created for ${newRequest.units} unit(s) of ${bloodGroup} (${urgency}).`,
      metadata: {
        bloodGroup,
        units: newRequest.units,
        urgency,
        city: newRequest.city,
        requiredBy: parsedRequiredBy ? parsedRequiredBy.toISOString() : null,
        confirmedOverDuplicateWarning: shouldBypassDuplicate && duplicates.length > 0,
      },
    });

    const formatted = formatRequestOutput(newRequest);

    res.status(201).json({
      success: true,
      message: 'Blood request created successfully.',
      data: formatted,
      ...formatted,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    List blood requests created by a hospital
// @route   GET /api/requests/hospital/:hospitalId?
const listHospitalRequests = async (req, res, next) => {
  try {
    const targetHospitalId = (req.params.hospitalId || req.user._id).toString();

    if (req.user.role !== 'admin' && targetHospitalId !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to view another hospital’s requests.',
      });
    }

    // Reconcile any overdue requests for this hospital first
    await expireOverdueRequests({ hospitalId: targetHospitalId });

    const requests = await BloodRequest.find({ hospital: targetHospitalId })
      .sort({ createdAt: -1 });

    const formatted = requests.map((r) => formatRequestOutput(r));

    res.status(200).json({
      success: true,
      count: formatted.length,
      data: formatted,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    List open blood requests (accessible to donors and hospitals; redacted for unauthenticated callers)
// @route   GET /api/requests/open
const listOpenRequests = async (req, res, next) => {
  try {
    await expireOverdueRequests();

    const requests = await BloodRequest.find({
      status: { $in: ACTIVE_REQUEST_STATUSES },
    }).sort({ createdAt: -1 });

    const redact = !req.user;
    const formatted = requests.map((r) => formatRequestOutput(r, { redactSensitive: redact }));

    res.status(200).json({
      success: true,
      count: formatted.length,
      data: formatted,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get single blood request by ID
// @route   GET /api/requests/:id
const getRequestById = async (req, res, next) => {
  try {
    await expireOverdueRequests({ requestId: req.params.id });

    const request = await BloodRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({
        success: false,
        message: 'Blood request not found.',
      });
    }

    const isAdmin = req.user.role === 'admin';
    const isOwnerHospital =
      req.user.role === 'hospital' && request.hospital.toString() === req.user._id.toString();

    if (!isAdmin && !isOwnerHospital) {
      if (req.user.role === 'donor') {
        const hasInvite = await DonationResponse.exists({
          requestId: request._id,
          donorId: req.user._id,
        });
        const isActive = ACTIVE_REQUEST_STATUSES.includes(request.status);
        if (!hasInvite && !isActive) {
          return res.status(403).json({
            success: false,
            message: 'Not authorized to view this blood request.',
          });
        }
      } else {
        return res.status(403).json({
          success: false,
          message: 'Not authorized to view this blood request.',
        });
      }
    }

    const formatted = formatRequestOutput(request, {
      redactSensitive: req.user.role === 'donor',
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

// @desc    Update blood request (status, units, notes, etc.)
// @route   PUT /api/requests/:id
const updateRequest = async (req, res, next) => {
  try {
    await expireOverdueRequests({ requestId: req.params.id });

    const request = await BloodRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({
        success: false,
        message: 'Blood request not found.',
      });
    }

    // Authorization: only hospital who created it or admin can update
    if (
      req.user.role !== 'admin' &&
      request.hospital.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to modify this request.',
      });
    }

    if (TERMINAL_REQUEST_STATUSES.includes(request.status) && req.user.role !== 'admin') {
      return res.status(400).json({
        success: false,
        message: `Requests in '${request.status}' state cannot be modified. Please create a new blood request if blood is still needed.`,
      });
    }

    const previousStatus = request.status;
    const allowed = [
      'status',
      'units',
      'urgency',
      'notes',
      'patientName',
      'requiredBy',
      'radiusKm',
      'contactPhone',
    ];

    const changedFields = [];
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        if (key === 'requiredBy') {
          const nextDeadline = parseUtcDate(req.body.requiredBy);
          if (req.body.requiredBy && !nextDeadline) {
            return res.status(400).json({
              success: false,
              message: 'Invalid required-by date/time.',
            });
          }
          if (nextDeadline && nextDeadline.getTime() <= Date.now()) {
            return res.status(400).json({
              success: false,
              message: 'Required-by date/time must be in the future.',
            });
          }
          request.requiredBy = nextDeadline;
          changedFields.push('requiredBy');
        } else if (request[key] !== req.body[key]) {
          request[key] = req.body[key];
          changedFields.push(key);
        }
      }
    }

    await request.save();

    if (request.status === 'cancelled' && previousStatus !== 'cancelled') {
      await DonationResponse.updateMany(
        { requestId: request._id, status: 'sent' },
        { $set: { status: 'cancelled' } }
      );
    }

    if (changedFields.length > 0 || previousStatus !== request.status) {
      const action =
        request.status === 'cancelled' && previousStatus !== 'cancelled'
          ? 'REQUEST_CANCELLED'
          : 'REQUEST_UPDATED';
      await recordRequestHistory({
        requestId: request._id,
        previousStatus,
        newStatus: request.status,
        action,
        user: req.user,
        reason:
          req.body.reason ||
          req.body.remarks ||
          (action === 'REQUEST_CANCELLED'
            ? 'Request cancelled by hospital.'
            : `Updated request fields: ${changedFields.join(', ')}.`),
        metadata: { changedFields },
      });
    }

    const formatted = formatRequestOutput(request);

    res.status(200).json({
      success: true,
      message: 'Request updated successfully.',
      data: formatted,
      ...formatted,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Delete blood request and related responses
// @route   DELETE /api/requests/:id
const deleteRequest = async (req, res, next) => {
  try {
    const request = await BloodRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({
        success: false,
        message: 'Blood request not found.',
      });
    }

    if (
      req.user.role !== 'admin' &&
      request.hospital.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this request.',
      });
    }

    await BloodRequest.findByIdAndDelete(req.params.id);
    await DonationResponse.deleteMany({ requestId: req.params.id });

    res.status(200).json({
      success: true,
      message: 'Blood request removed successfully.',
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Find matching donors for a specific blood request
// @route   GET /api/requests/:id/matching-donors
const getMatchingDonorsForRequest = async (req, res, next) => {
  try {
    await expireOverdueRequests({ requestId: req.params.id });

    const request = await BloodRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({
        success: false,
        message: 'Blood request not found.',
      });
    }

    if (
      req.user.role !== 'admin' &&
      request.hospital.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to run donor matching for this request.',
      });
    }

    if (TERMINAL_REQUEST_STATUSES.includes(request.status) || isRequestPastDeadline(request)) {
      return res.status(400).json({
        success: false,
        message: `Donor matching is disabled because this blood request is ${request.status}.`,
        code: 'REQUEST_NOT_ACTIONABLE',
      });
    }

    const { radiusKm, availableOnly, verifiedOnly, search } = req.query;

    const matchResults = await findMatchingDonors({
      bloodGroup: request.bloodGroup,
      city: request.city,
      latitude: request.latitude,
      longitude: request.longitude,
      radiusKm: radiusKm ? Number(radiusKm) : request.radiusKm,
      availableOnly: availableOnly === 'true',
      verifiedOnly: verifiedOnly === 'true',
      search: search || '',
    });

    res.status(200).json({
      success: true,
      request: formatRequestOutput(request),
      ...matchResults,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Donor self-applies to an open blood request
// @route   POST /api/requests/:id/apply
const applyToRequest = async (req, res, next) => {
  try {
    await expireOverdueRequests({ requestId: req.params.id });

    const request = await BloodRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ success: false, message: 'Blood request not found.' });
    }

    if (TERMINAL_REQUEST_STATUSES.includes(request.status) || isRequestPastDeadline(request)) {
      return res.status(400).json({
        success: false,
        message:
          request.status === 'expired'
            ? 'This blood request has expired and is no longer accepting applications.'
            : 'This blood request is no longer accepting applications.',
      });
    }

    // Fetch the donor profile
    const donorProfile = await DonorProfile.findOne({ user: req.user._id });
    if (!donorProfile) {
      return res.status(404).json({ success: false, message: 'Donor profile not found.' });
    }

    // Blood group compatibility check
    const compatibleGroups = getCompatibleDonorGroups(request.bloodGroup);
    if (!compatibleGroups.includes(donorProfile.bloodGroup)) {
      return res.status(400).json({
        success: false,
        message: `Your blood group (${donorProfile.bloodGroup}) is not compatible with this request (${request.bloodGroup}). Compatible donor groups: ${compatibleGroups.join(', ')}.`,
      });
    }

    // Prevent duplicate application
    const existing = await DonationResponse.findOne({
      requestId: request._id,
      donorId: req.user._id,
    });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'You have already applied to this blood request.',
        data: { status: existing.status },
      });
    }

    // Fetch hospital profile for name
    const hospitalProfile = await HospitalProfile.findOne({ user: request.hospital });

    // Create the DonationResponse (donor-initiated)
    const responseDoc = await DonationResponse.create({
      requestId: request._id,
      donorId: req.user._id,
      hospitalId: request.hospital,
      requestBloodGroup: request.bloodGroup,
      hospitalName: request.hospitalName || (hospitalProfile && hospitalProfile.hospitalName) || 'Hospital',
      donorName: donorProfile.name,
      donorBloodGroup: donorProfile.bloodGroup,
      donorPhone: donorProfile.phone,
      status: 'sent',
      message: req.body.message ? req.body.message.trim() : '',
    });

    const previousStatus = request.status;
    if (request.status === 'pending') {
      request.status = 'sent';
      await request.save();
    }

    await recordRequestHistory({
      requestId: request._id,
      previousStatus,
      newStatus: request.status,
      action: 'DONOR_APPLIED',
      user: req.user,
      performedByName: donorProfile.name,
      reason: `Donor ${donorProfile.name} (${donorProfile.bloodGroup}) volunteered to donate.`,
    });

    // Notify the hospital
    await notifyHospitalOfDonorApplication({
      hospitalUserId: request.hospital,
      donorName: donorProfile.name,
      bloodGroup: donorProfile.bloodGroup,
      requestBloodGroup: request.bloodGroup,
    });

    const obj = responseDoc.toObject();
    res.status(201).json({
      success: true,
      message: 'You have successfully applied to this blood request. The hospital will be notified.',
      data: {
        ...obj,
        id: obj._id.toString(),
        requestId: obj.requestId.toString(),
        donorId: obj.donorId.toString(),
        hospitalId: obj.hospitalId.toString(),
      },
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get immutable audit history timeline for a blood request
// @route   GET /api/requests/:id/history
const getRequestHistory = async (req, res, next) => {
  try {
    await expireOverdueRequests({ requestId: req.params.id });

    const request = await BloodRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({
        success: false,
        message: 'Blood request not found.',
      });
    }

    if (
      req.user.role !== 'admin' &&
      request.hospital.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to inspect status history for this request.',
      });
    }

    const history = await getHistoryForRequest(req.params.id);

    res.status(200).json({
      success: true,
      count: history.length,
      data: history,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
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
};

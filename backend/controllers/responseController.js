const DonationResponse = require('../models/DonationResponse');
const BloodRequest = require('../models/BloodRequest');
const DonorProfile = require('../models/DonorProfile');
const {
  notifyDonorsOfRequest,
  notifyHospitalOfDonorResponse,
  notifyDonorOfCompletion,
} = require('../services/notificationService');
const {
  TERMINAL_REQUEST_STATUSES,
  expireOverdueRequests,
  isRequestPastDeadline,
} = require('../services/expiryService');
const { recordRequestHistory } = require('../services/historyService');

const formatResponseOutput = (doc) => {
  const obj = doc.toObject ? doc.toObject() : doc;
  return {
    ...obj,
    id: obj._id.toString(),
    requestId: (obj.requestId._id || obj.requestId).toString(),
    donorId: (obj.donorId._id || obj.donorId).toString(),
    hospitalId: (obj.hospitalId._id || obj.hospitalId).toString(),
  };
};

// @desc    Hospital sends donation requests to selected donors
// @route   POST /api/responses/send
const sendToDonors = async (req, res, next) => {
  try {
    const { requestId, donorIds, message = '' } = req.body;

    if (!requestId || !Array.isArray(donorIds) || donorIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'requestId and an array of donorIds are required.',
      });
    }

    await expireOverdueRequests({ requestId });

    const bloodRequest = await BloodRequest.findById(requestId);
    if (!bloodRequest) {
      return res.status(404).json({
        success: false,
        message: 'Blood request not found.',
      });
    }

    // Verify hospital owns this request
    if (
      req.user.role !== 'admin' &&
      bloodRequest.hospital.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to send invitations for this request.',
      });
    }

    if (TERMINAL_REQUEST_STATUSES.includes(bloodRequest.status) || isRequestPastDeadline(bloodRequest)) {
      return res.status(400).json({
        success: false,
        message: `Cannot send donor requests because this blood request is ${bloodRequest.status}.`,
      });
    }

    const createdResponses = [];
    const validDonorUserIds = [];
    const invitedDonorNames = [];

    for (const rawDonorId of donorIds) {
      // Resolve donor profile whether passed User._id or DonorProfile._id
      const donor = await DonorProfile.findOne({
        $or: [{ user: rawDonorId }, { _id: rawDonorId }],
      });
      if (!donor) continue;

      const resolvedUserId = donor.user;

      // Check if response already exists
      const existing = await DonationResponse.findOne({
        requestId: bloodRequest._id,
        donorId: resolvedUserId,
      });

      if (existing) continue;

      const responseDoc = await DonationResponse.create({
        requestId: bloodRequest._id,
        donorId: resolvedUserId,
        hospitalId: bloodRequest.hospital,
        requestBloodGroup: bloodRequest.bloodGroup,
        hospitalName: bloodRequest.hospitalName,
        donorName: donor.name,
        donorBloodGroup: donor.bloodGroup,
        donorPhone: donor.phone,
        status: 'sent',
        message: message.trim(),
      });

      createdResponses.push(formatResponseOutput(responseDoc));
      validDonorUserIds.push(resolvedUserId);
      invitedDonorNames.push(donor.name);
    }

    if (createdResponses.length > 0) {
      const previousStatus = bloodRequest.status;
      bloodRequest.status = 'sent';
      await bloodRequest.save();

      await recordRequestHistory({
        requestId: bloodRequest._id,
        previousStatus,
        newStatus: bloodRequest.status,
        action: 'DONOR_MATCHED',
        user: req.user,
        performedByName: bloodRequest.hospitalName,
        reason: `Dispatched request to ${createdResponses.length} matched donor(s): ${invitedDonorNames.join(', ')}.`,
        metadata: {
          invitedCount: createdResponses.length,
          donorNames: invitedDonorNames,
        },
      });

      // Trigger notifications to donors
      await notifyDonorsOfRequest(validDonorUserIds, bloodRequest);
    }

    res.status(201).json({
      success: true,
      message: `Requests dispatched to ${createdResponses.length} donor(s).`,
      count: createdResponses.length,
      data: createdResponses,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    List responses for a specific blood request
// @route   GET /api/responses/request/:requestId
const listForRequest = async (req, res, next) => {
  try {
    const bloodRequest = await BloodRequest.findById(req.params.requestId);
    if (!bloodRequest) {
      return res.status(404).json({
        success: false,
        message: 'Blood request not found.',
      });
    }

    const isAdmin = req.user.role === 'admin';
    const isOwnerHospital =
      req.user.role === 'hospital' &&
      bloodRequest.hospital.toString() === req.user._id.toString();

    if (!isAdmin && !isOwnerHospital) {
      if (req.user.role === 'donor') {
        const ownResponses = await DonationResponse.find({
          requestId: req.params.requestId,
          donorId: req.user._id,
        }).sort({ createdAt: -1 });
        const formattedOwn = ownResponses.map(formatResponseOutput);
        return res.status(200).json({
          success: true,
          count: formattedOwn.length,
          data: formattedOwn,
        });
      }
      return res.status(403).json({
        success: false,
        message: 'Not authorized to view responses for this blood request.',
      });
    }

    const responses = await DonationResponse.find({
      requestId: req.params.requestId,
    }).sort({ createdAt: -1 });

    const formatted = responses.map(formatResponseOutput);

    res.status(200).json({
      success: true,
      count: formatted.length,
      data: formatted,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    List requests sent to a donor
// @route   GET /api/responses/donor/:donorId?
const listForDonor = async (req, res, next) => {
  try {
    const donorId = (req.params.donorId || req.user._id).toString();

    if (req.user.role !== 'admin' && donorId !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to view another donor’s responses.',
      });
    }

    await expireOverdueRequests();

    const responses = await DonationResponse.find({
      donorId,
    }).sort({ createdAt: -1 });

    const formatted = responses.map(formatResponseOutput);

    res.status(200).json({
      success: true,
      count: formatted.length,
      data: formatted,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Donor responds to request (accepts or declines)
// @route   POST /api/responses/:id/respond
const respondToRequest = async (req, res, next) => {
  try {
    const { status, message = '' } = req.body;
    if (!['accepted', 'declined'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be 'accepted' or 'declined'.",
      });
    }

    const response = await DonationResponse.findById(req.params.id);
    if (!response) {
      return res.status(404).json({
        success: false,
        message: 'Donation response record not found.',
      });
    }

    // Verify donor ownership
    if (
      req.user.role !== 'admin' &&
      response.donorId.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to respond to this request.',
      });
    }

    // Check parent request expiry BEFORE allowing response
    await expireOverdueRequests({ requestId: response.requestId });
    const bloodRequest = await BloodRequest.findById(response.requestId);

    if (!bloodRequest) {
      return res.status(404).json({
        success: false,
        message: 'Associated blood request no longer exists.',
      });
    }

    if (
      bloodRequest.status === 'expired' ||
      isRequestPastDeadline(bloodRequest) ||
      ['completed', 'fulfilled', 'cancelled'].includes(bloodRequest.status)
    ) {
      return res.status(400).json({
        success: false,
        message:
          bloodRequest.status === 'expired' || isRequestPastDeadline(bloodRequest)
            ? 'This blood request has expired and can no longer be accepted or declined.'
            : `This blood request is already ${bloodRequest.status} and cannot accept responses.`,
      });
    }

    if (response.status === 'completed' || response.status === 'cancelled') {
      return res.status(400).json({
        success: false,
        message: `This invitation is already ${response.status} and cannot be changed.`,
      });
    }

    response.status = status;
    response.message = message.trim();
    response.respondedAt = new Date();
    await response.save();

    const previousStatus = bloodRequest.status;
    if (status === 'accepted') {
      bloodRequest.status = 'accepted';
    } else if (status === 'declined') {
      const remaining = await DonationResponse.find({
        requestId: bloodRequest._id,
      });
      const allDeclined = remaining.length > 0 && remaining.every((r) => r.status === 'declined');
      if (allDeclined) {
        bloodRequest.status = 'declined';
      }
    }
    await bloodRequest.save();

    await recordRequestHistory({
      requestId: bloodRequest._id,
      previousStatus,
      newStatus: bloodRequest.status,
      action: status === 'accepted' ? 'DONOR_ACCEPTED' : 'DONOR_DECLINED',
      user: req.user,
      performedByName: response.donorName || 'Donor',
      reason:
        message.trim() ||
        `Donor ${response.donorName || ''} (${response.donorBloodGroup || ''}) ${status} the request.`,
    });

    // Notify the hospital
    await notifyHospitalOfDonorResponse({
      hospitalUserId: response.hospitalId,
      donorName: response.donorName,
      bloodGroup: response.donorBloodGroup,
      status,
      requestBloodGroup: response.requestBloodGroup,
    });

    const formatted = formatResponseOutput(response);

    res.status(200).json({
      success: true,
      message: `You have successfully ${status} the blood request.`,
      data: formatted,
      ...formatted,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Hospital marks donation completed
// @route   POST /api/responses/:id/complete
const markCompleted = async (req, res, next) => {
  try {
    const response = await DonationResponse.findById(req.params.id);
    if (!response) {
      return res.status(404).json({
        success: false,
        message: 'Donation record not found.',
      });
    }

    // Verify hospital ownership
    if (
      req.user.role !== 'admin' &&
      response.hospitalId.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to mark this donation completed.',
      });
    }

    await expireOverdueRequests({ requestId: response.requestId });
    const bloodRequest = await BloodRequest.findById(response.requestId);
    if (bloodRequest && ['expired', 'cancelled'].includes(bloodRequest.status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot complete a donation on a ${bloodRequest.status} blood request.`,
      });
    }

    response.status = 'completed';
    response.completedAt = new Date();
    await response.save();

    if (bloodRequest) {
      const previousStatus = bloodRequest.status;
      bloodRequest.status = 'completed';
      await bloodRequest.save();

      await recordRequestHistory({
        requestId: bloodRequest._id,
        previousStatus,
        newStatus: 'completed',
        action: 'REQUEST_COMPLETED',
        user: req.user,
        performedByName: bloodRequest.hospitalName,
        reason: `Donation completed with donor ${response.donorName} (${response.donorBloodGroup}).`,
      });
    }

    // Update donor profile stats
    const donor = await DonorProfile.findOne({ user: response.donorId });
    if (donor) {
      donor.lastDonationDate = new Date();
      donor.donationCount = (donor.donationCount || 0) + 1;
      await donor.save();
    }

    // Notify donor of completion & gratitude
    await notifyDonorOfCompletion({
      donorUserId: response.donorId,
      hospitalName: response.hospitalName,
    });

    const formatted = formatResponseOutput(response);

    res.status(200).json({
      success: true,
      message: 'Donation marked as completed successfully.',
      data: formatted,
      ...formatted,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  sendToDonors,
  listForRequest,
  listForDonor,
  respondToRequest,
  markCompleted,
};

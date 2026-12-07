const BloodRequest = require('../models/BloodRequest');
const DonationResponse = require('../models/DonationResponse');
const { recordRequestHistory } = require('./historyService');
const { notifyHospitalOfRequestExpiry } = require('./notificationService');

const ACTIVE_REQUEST_STATUSES = ['pending', 'sent', 'active', 'accepted'];
const EXPIRABLE_REQUEST_STATUSES = ['pending', 'sent', 'active', 'accepted', 'declined'];
const TERMINAL_REQUEST_STATUSES = ['completed', 'fulfilled', 'cancelled', 'expired'];

let schedulerTimer = null;
let schedulerBusy = false;

const isRequestPastDeadline = (requestDoc, now = new Date()) => {
  if (!requestDoc || !requestDoc.requiredBy) return false;
  const deadlineMs = new Date(requestDoc.requiredBy).getTime();
  if (Number.isNaN(deadlineMs)) return false;
  return deadlineMs <= now.getTime();
};

/**
 * Finds and transitions overdue BloodRequest documents to 'expired' safely and idempotently.
 * Uses atomic conditional updates so repeated or concurrent runs never duplicate history or notifications.
 */
const expireOverdueRequests = async ({ hospitalId = null, requestId = null, now = new Date() } = {}) => {
  const query = {
    status: { $in: EXPIRABLE_REQUEST_STATUSES },
    requiredBy: { $ne: null, $lte: now },
  };

  if (hospitalId) {
    query.hospital = hospitalId;
  }
  if (requestId) {
    query._id = requestId;
  }

  const candidates = await BloodRequest.find(query).select('_id');
  if (candidates.length === 0) {
    return [];
  }

  const expiredRequests = [];

  for (const candidate of candidates) {
    // Atomic state transition: only one concurrent runner wins when status is still expirable
    const prior = await BloodRequest.findOneAndUpdate(
      {
        _id: candidate._id,
        status: { $in: EXPIRABLE_REQUEST_STATUSES },
        requiredBy: { $ne: null, $lte: now },
      },
      {
        $set: {
          status: 'expired',
          expiredAt: now,
        },
      },
      { returnDocument: 'before' }
    );

    if (!prior) {
      continue;
    }

    // Cancel unanswered donor invitations on this expired request so donors cannot respond
    await DonationResponse.updateMany(
      { requestId: prior._id, status: 'sent' },
      { $set: { status: 'cancelled' } }
    );

    // Record immutable audit history entry
    await recordRequestHistory({
      requestId: prior._id,
      previousStatus: prior.status,
      newStatus: 'expired',
      action: 'REQUEST_EXPIRED',
      performedByRole: 'system',
      performedByName: 'Automatic Expiry Service',
      reason: `Request expired automatically after required-by UTC deadline (${new Date(prior.requiredBy).toISOString()}) passed.`,
    });

    // Claim notification lock atomically so notification is sent at most once
    const notifClaimed = await BloodRequest.findOneAndUpdate(
      {
        _id: prior._id,
        expiryNotifiedAt: null,
      },
      {
        $set: { expiryNotifiedAt: now },
      },
      { returnDocument: 'after' }
    );

    if (notifClaimed) {
      await notifyHospitalOfRequestExpiry({
        hospitalUserId: prior.hospital,
        bloodGroup: prior.bloodGroup,
        units: prior.units,
        city: prior.city,
        requestId: prior._id.toString(),
      });
    }

    expiredRequests.push(prior._id.toString());
  }

  return expiredRequests;
};

const startExpiryScheduler = (intervalMs = Number(process.env.EXPIRY_CHECK_INTERVAL_MS) || 60000) => {
  if (schedulerTimer) return schedulerTimer;

  const runCheck = async () => {
    if (schedulerBusy) return;
    schedulerBusy = true;
    try {
      const expired = await expireOverdueRequests();
      if (expired.length > 0) {
        console.log(`[BloodBridge Expiry] Marked ${expired.length} overdue request(s) as expired.`);
      }
    } catch (err) {
      console.error(`[BloodBridge Expiry] Scheduled check failed: ${err.message}`);
    } finally {
      schedulerBusy = false;
    }
  };

  // Run once on startup and then periodically
  runCheck();
  schedulerTimer = setInterval(runCheck, intervalMs);
  if (typeof schedulerTimer.unref === 'function') {
    schedulerTimer.unref();
  }
  return schedulerTimer;
};

const stopExpiryScheduler = () => {
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
};

module.exports = {
  ACTIVE_REQUEST_STATUSES,
  EXPIRABLE_REQUEST_STATUSES,
  TERMINAL_REQUEST_STATUSES,
  isRequestPastDeadline,
  expireOverdueRequests,
  startExpiryScheduler,
  stopExpiryScheduler,
};

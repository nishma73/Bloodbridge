const User = require('../models/User');
const DonorProfile = require('../models/DonorProfile');
const HospitalProfile = require('../models/HospitalProfile');
const BloodRequest = require('../models/BloodRequest');
const DonationResponse = require('../models/DonationResponse');
const { expireOverdueRequests, ACTIVE_REQUEST_STATUSES } = require('./expiryService');

const ALL_BLOOD_GROUPS = ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'];

const parseDateBounds = (startDateRaw, endDateRaw) => {
  let startDate = null;
  let endDate = null;

  if (startDateRaw) {
    const parsed = new Date(startDateRaw);
    if (!Number.isNaN(parsed.getTime())) {
      startDate = parsed;
    }
  }

  if (endDateRaw) {
    const parsed = new Date(endDateRaw);
    if (!Number.isNaN(parsed.getTime())) {
      // If YYYY-MM-DD date string without time component, include the full UTC day
      if (/^\d{4}-\d{2}-\d{2}$/.test(String(endDateRaw).trim())) {
        parsed.setUTCHours(23, 59, 59, 999);
      }
      endDate = parsed;
    }
  }

  const createdAtFilter = {};
  if (startDate) createdAtFilter.$gte = startDate;
  if (endDate) createdAtFilter.$lte = endDate;

  return {
    startDate,
    endDate,
    hasRange: Boolean(startDate || endDate),
    matchCreatedAt: Object.keys(createdAtFilter).length > 0 ? { createdAt: createdAtFilter } : {},
  };
};

const getAdminAnalytics = async ({ startDate: startRaw, endDate: endRaw } = {}) => {
  // Ensure expired requests are reconciled before computing analytics
  await expireOverdueRequests();

  const { startDate, endDate, hasRange, matchCreatedAt } = parseDateBounds(startRaw, endRaw);

  const [
    totalDonors,
    totalHospitals,
    verifiedHospitals,
    pendingHospitals,
    newDonorsInRange,
    newHospitalsInRange,
    requestBreakdownAgg,
    bloodGroupAgg,
    monthlyTrendsAgg,
    responseBreakdownAgg,
    requestsForTiming,
  ] = await Promise.all([
    User.countDocuments({ role: 'donor' }),
    User.countDocuments({ role: 'hospital' }),
    HospitalProfile.countDocuments({ verified: true }),
    HospitalProfile.countDocuments({ verified: false }),
    hasRange ? DonorProfile.countDocuments(matchCreatedAt) : User.countDocuments({ role: 'donor' }),
    hasRange ? HospitalProfile.countDocuments(matchCreatedAt) : User.countDocuments({ role: 'hospital' }),
    BloodRequest.aggregate([
      { $match: matchCreatedAt },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          units: { $sum: '$units' },
        },
      },
    ]),
    BloodRequest.aggregate([
      { $match: matchCreatedAt },
      {
        $group: {
          _id: '$bloodGroup',
          requests: { $sum: 1 },
          units: { $sum: '$units' },
          completed: {
            $sum: {
              $cond: [{ $in: ['$status', ['completed', 'fulfilled']] }, 1, 0],
            },
          },
        },
      },
    ]),
    BloodRequest.aggregate([
      { $match: matchCreatedAt },
      {
        $group: {
          _id: {
            $dateToString: { format: '%Y-%m', date: '$createdAt', timezone: 'UTC' },
          },
          total: { $sum: 1 },
          active: {
            $sum: {
              $cond: [{ $in: ['$status', ACTIVE_REQUEST_STATUSES] }, 1, 0],
            },
          },
          completed: {
            $sum: {
              $cond: [{ $in: ['$status', ['completed', 'fulfilled']] }, 1, 0],
            },
          },
          expired: {
            $sum: { $cond: [{ $eq: ['$status', 'expired'] }, 1, 0] },
          },
          cancelled: {
            $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] },
          },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    DonationResponse.aggregate([
      { $match: matchCreatedAt },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
    ]),
    BloodRequest.find(matchCreatedAt).select('_id createdAt').lean(),
  ]);

  // Summarize request status breakdown
  const statusMap = {};
  let totalRequests = 0;
  let totalUnitsRequested = 0;
  for (const row of requestBreakdownAgg) {
    statusMap[row._id] = row.count;
    totalRequests += row.count;
    totalUnitsRequested += row.units || 0;
  }

  const activeRequests = ACTIVE_REQUEST_STATUSES.reduce((sum, s) => sum + (statusMap[s] || 0), 0);
  const completedRequests = (statusMap.completed || 0) + (statusMap.fulfilled || 0);
  const expiredRequests = statusMap.expired || 0;
  const cancelledRequests = statusMap.cancelled || 0;
  const declinedRequests = statusMap.declined || 0;

  // Summarize response acceptance rate
  const respMap = {};
  let totalResponses = 0;
  for (const row of responseBreakdownAgg) {
    respMap[row._id] = row.count;
    totalResponses += row.count;
  }
  const acceptedOrCompletedResponses = (respMap.accepted || 0) + (respMap.completed || 0);
  const declinedResponses = respMap.declined || 0;
  const decidedResponses = acceptedOrCompletedResponses + declinedResponses;

  const donorAcceptanceRate = {
    overallPercent:
      totalResponses > 0
        ? Math.round((acceptedOrCompletedResponses / totalResponses) * 1000) / 10
        : null,
    decidedPercent:
      decidedResponses > 0
        ? Math.round((acceptedOrCompletedResponses / decidedResponses) * 1000) / 10
        : null,
    totalResponses,
    acceptedOrCompleted: acceptedOrCompletedResponses,
    declined: declinedResponses,
    awaiting: respMap.sent || 0,
    cancelled: respMap.cancelled || 0,
  };

  // Blood group demand distribution across all 8 groups
  const bgMap = new Map(bloodGroupAgg.map((row) => [row._id, row]));
  const bloodGroupDemand = ALL_BLOOD_GROUPS.map((group) => {
    const entry = bgMap.get(group);
    return {
      bloodGroup: group,
      requests: entry ? entry.requests : 0,
      units: entry ? entry.units : 0,
      completed: entry ? entry.completed : 0,
    };
  });

  // Monthly trends
  const monthlyTrends = monthlyTrendsAgg.map((row) => ({
    month: row._id,
    total: row.total,
    active: row.active,
    completed: row.completed,
    expired: row.expired,
    cancelled: row.cancelled,
  }));

  // Average time to receive first donor response
  let averageFirstResponse = {
    averageMinutes: null,
    sampleCount: 0,
    totalRequestsInRange: requestsForTiming.length,
    skippedInvalidSamples: 0,
    note:
      requestsForTiming.length === 0
        ? 'No blood requests recorded in this date range.'
        : 'No donor response timestamps (respondedAt) recorded for requests in this range yet.',
  };

  if (requestsForTiming.length > 0) {
    const reqCreatedMap = new Map(
      requestsForTiming.map((r) => [r._id.toString(), new Date(r.createdAt).getTime()])
    );
    const reqIds = requestsForTiming.map((r) => r._id);

    const firstResponses = await DonationResponse.aggregate([
      {
        $match: {
          requestId: { $in: reqIds },
          respondedAt: { $ne: null },
        },
      },
      {
        $group: {
          _id: '$requestId',
          firstRespondedAt: { $min: '$respondedAt' },
        },
      },
    ]);

    let totalDiffMinutes = 0;
    let validCount = 0;
    let skipped = 0;

    for (const item of firstResponses) {
      const reqCreatedMs = reqCreatedMap.get(item._id.toString());
      const respMs = new Date(item.firstRespondedAt).getTime();
      if (!reqCreatedMs || Number.isNaN(respMs)) continue;

      const diffMs = respMs - reqCreatedMs;
      if (diffMs < 0) {
        skipped += 1;
        continue;
      }
      totalDiffMinutes += diffMs / 60000;
      validCount += 1;
    }

    if (validCount > 0) {
      averageFirstResponse = {
        averageMinutes: Math.round((totalDiffMinutes / validCount) * 10) / 10,
        sampleCount: validCount,
        totalRequestsInRange: requestsForTiming.length,
        skippedInvalidSamples: skipped,
        note: null,
      };
    } else if (skipped > 0) {
      averageFirstResponse.skippedInvalidSamples = skipped;
      averageFirstResponse.note =
        'Existing donor responses lack valid post-creation timestamps for elapsed-time calculation.';
    }
  }

  return {
    filters: {
      startDate: startDate ? startDate.toISOString() : null,
      endDate: endDate ? endDate.toISOString() : null,
    },
    summary: {
      totalDonors,
      totalHospitals,
      verifiedHospitals,
      pendingHospitals,
      newDonorsInRange,
      newHospitalsInRange,
      totalRequests,
      activeRequests,
      completedRequests,
      expiredRequests,
      cancelledRequests,
      declinedRequests,
      totalUnitsRequested,
    },
    donorAcceptanceRate,
    averageFirstResponse,
    bloodGroupDemand,
    monthlyTrends,
  };
};

module.exports = {
  parseDateBounds,
  getAdminAnalytics,
};

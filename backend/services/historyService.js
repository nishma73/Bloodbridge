const RequestHistory = require('../models/RequestHistory');
const DonorProfile = require('../models/DonorProfile');
const HospitalProfile = require('../models/HospitalProfile');

const resolveActorName = async (user) => {
  if (!user) return 'System';
  if (user.hospitalName) return user.hospitalName;
  if (user.name) return user.name;

  if (user.role === 'hospital') {
    const profile = await HospitalProfile.findOne({ user: user._id }).select('hospitalName');
    if (profile && profile.hospitalName) return profile.hospitalName;
  } else if (user.role === 'donor') {
    const profile = await DonorProfile.findOne({ user: user._id }).select('name');
    if (profile && profile.name) return profile.name;
  } else if (user.role === 'admin') {
    return user.email ? `Admin (${user.email})` : 'Administrator';
  }

  return user.email || 'User';
};

const formatHistoryEntry = (doc) => {
  const obj = doc.toObject ? doc.toObject() : doc;
  return {
    ...obj,
    id: obj._id.toString(),
    requestId: (obj.requestId._id || obj.requestId).toString(),
    performedBy: obj.performedBy ? (obj.performedBy._id || obj.performedBy).toString() : null,
  };
};

const recordRequestHistory = async ({
  requestId,
  previousStatus = null,
  newStatus,
  action,
  user = null,
  performedBy = null,
  performedByName = null,
  performedByRole = null,
  reason = '',
  metadata = {},
}) => {
  const actorId = performedBy || (user ? user._id : null);
  const actorRole = performedByRole || (user ? user.role : 'system');
  const actorName = performedByName || (user ? await resolveActorName(user) : 'System');

  const entry = await RequestHistory.create({
    requestId,
    previousStatus: previousStatus || null,
    newStatus,
    action,
    performedBy: actorId,
    performedByName: actorName,
    performedByRole: actorRole,
    reason: String(reason || '').trim(),
    metadata: metadata || {},
  });

  return formatHistoryEntry(entry);
};

const getHistoryForRequest = async (requestId) => {
  const entries = await RequestHistory.find({ requestId })
    .sort({ createdAt: 1, _id: 1 });
  return entries.map(formatHistoryEntry);
};

module.exports = {
  resolveActorName,
  formatHistoryEntry,
  recordRequestHistory,
  getHistoryForRequest,
};

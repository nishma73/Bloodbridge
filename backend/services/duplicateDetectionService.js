const BloodRequest = require('../models/BloodRequest');
const { calculateDistanceKm } = require('../utils/geo');
const { ACTIVE_REQUEST_STATUSES, expireOverdueRequests } = require('./expiryService');

const DUPLICATE_TIME_WINDOW_MS = 24 * 60 * 60 * 1000; // 24 hours
const DUPLICATE_DISTANCE_THRESHOLD_KM = 2;

const normalizeCity = (value) => String(value || '').trim().toLowerCase();

/**
 * Checks if the same hospital already has an equivalent active (non-expired, non-closed)
 * blood request matching blood group, similar location, and similar required-by timeframe.
 */
const findDuplicateRequests = async ({
  hospitalId,
  bloodGroup,
  city = '',
  latitude = null,
  longitude = null,
  requiredBy = null,
}) => {
  if (!hospitalId || !bloodGroup) return [];

  // Ensure any overdue requests for this hospital are transitioned to expired first
  await expireOverdueRequests({ hospitalId });

  const candidates = await BloodRequest.find({
    hospital: hospitalId,
    bloodGroup,
    status: { $in: ACTIVE_REQUEST_STATUSES },
  }).sort({ createdAt: -1 });

  if (candidates.length === 0) return [];

  const targetCity = normalizeCity(city);
  const targetRequiredByMs = requiredBy ? new Date(requiredBy).getTime() : null;
  const nowMs = Date.now();

  return candidates.filter((existing) => {
    // 1. Location similarity: within threshold km or same normalized city when coordinates unavailable
    const distKm = calculateDistanceKm(
      latitude,
      longitude,
      existing.latitude,
      existing.longitude
    );
    const sameCity =
      Boolean(targetCity) &&
      Boolean(existing.city) &&
      normalizeCity(existing.city) === targetCity;

    const similarLocation =
      distKm !== null ? distKm <= DUPLICATE_DISTANCE_THRESHOLD_KM : sameCity;

    if (!similarLocation) {
      return false;
    }

    // 2. Required-by timeframe similarity
    const existingReqByMs = existing.requiredBy ? new Date(existing.requiredBy).getTime() : null;
    if (
      targetRequiredByMs &&
      !Number.isNaN(targetRequiredByMs) &&
      existingReqByMs &&
      !Number.isNaN(existingReqByMs)
    ) {
      return Math.abs(targetRequiredByMs - existingReqByMs) <= DUPLICATE_TIME_WINDOW_MS;
    }

    // Fallback when either request has no requiredBy: only warn for active requests created recently
    const existingCreatedMs = existing.createdAt ? new Date(existing.createdAt).getTime() : 0;
    return nowMs - existingCreatedMs <= DUPLICATE_TIME_WINDOW_MS;
  });
};

module.exports = {
  DUPLICATE_TIME_WINDOW_MS,
  DUPLICATE_DISTANCE_THRESHOLD_KM,
  findDuplicateRequests,
};

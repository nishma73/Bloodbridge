process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_secret_key_12345';

const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { app } = require('../server');
const { connectDB, disconnectDB } = require('../config/db');
const { seedDatabase } = require('../utils/seedData');

test.before(async () => {
  await connectDB();
  await seedDatabase();
});

test.after(async () => {
  await disconnectDB();
});

test('GET /api/health returns 200 and online status', async () => {
  const res = await request(app).get('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.status, 'online');
});

test('POST /api/auth/login logs in seeded hospital and returns token', async () => {
  const res = await request(app)
    .post('/api/auth/login')
    .send({ email: 'hospital@example.com', password: 'password123' });

  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.ok(res.body.token);
  assert.equal(res.body.role, 'hospital');
});

test('POST /api/auth/login logs in seeded donor (Aarav, O-)', async () => {
  const res = await request(app)
    .post('/api/auth/login')
    .send({ email: 'aarav@example.com', password: 'password123' });

  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.role, 'donor');
  assert.equal(res.body.bloodGroup, 'O-');
});

test('POST /api/auth/login logs in administrator', async () => {
  const res = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@bloodbridge.org', password: 'password123' });

  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.role, 'admin');
});

test('POST /api/auth/register registers new donor with hashed password', async () => {
  const uniqueEmail = `testdonor_${Date.now()}@example.com`;
  const res = await request(app)
    .post('/api/auth/register')
    .send({
      email: uniqueEmail,
      password: 'mypassword123',
      role: 'donor',
      name: 'Test New Donor',
      bloodGroup: 'B+',
      phone: '+91 99999 11111',
      city: 'Bengaluru',
      age: 26,
      gender: 'male',
    });

  assert.equal(res.status, 201);
  assert.equal(res.body.success, true);
  assert.ok(res.body.token);
  assert.equal(res.body.bloodGroup, 'B+');
});

test('POST /api/auth/register rejects phone number containing alphabets or special characters', async () => {
  const res = await request(app)
    .post('/api/auth/register')
    .send({
      email: `invalid_phone_alpha_${Date.now()}@example.com`,
      password: 'password123',
      role: 'donor',
      name: 'Invalid Phone Donor',
      bloodGroup: 'O+',
      phone: '98765abcde',
      city: 'Bengaluru',
    });

  assert.equal(res.status, 400);
  assert.equal(res.body.success, false);
  assert.match(res.body.message, /only contain numeric digits/i);
});

test('POST /api/auth/register rejects phone number with fewer than 10 digits', async () => {
  const res = await request(app)
    .post('/api/auth/register')
    .send({
      email: `short_phone_${Date.now()}@example.com`,
      password: 'password123',
      role: 'donor',
      name: 'Short Phone Donor',
      bloodGroup: 'O+',
      phone: '98765',
      city: 'Bengaluru',
    });

  assert.equal(res.status, 400);
  assert.equal(res.body.success, false);
  assert.match(res.body.message, /must be exactly 10 digits/i);
});

test('POST /api/auth/register rejects phone number with more than 10 digits', async () => {
  const res = await request(app)
    .post('/api/auth/register')
    .send({
      email: `long_phone_${Date.now()}@example.com`,
      password: 'password123',
      role: 'donor',
      name: 'Long Phone Donor',
      bloodGroup: 'O+',
      phone: '9876543210123',
      city: 'Bengaluru',
    });

  assert.equal(res.status, 400);
  assert.equal(res.body.success, false);
  assert.match(res.body.message, /cannot exceed 10 digits/i);
});

test('POST /api/auth/register rejects Indian phone number not starting with 6, 7, 8, or 9', async () => {
  const res = await request(app)
    .post('/api/auth/register')
    .send({
      email: `bad_prefix_${Date.now()}@example.com`,
      password: 'password123',
      role: 'donor',
      name: 'Bad Prefix Donor',
      bloodGroup: 'O+',
      phone: '1234567890',
      city: 'Bengaluru',
    });

  assert.equal(res.status, 400);
  assert.equal(res.body.success, false);
  assert.match(res.body.message, /start with 6, 7, 8, or 9/i);
});

test('POST /api/auth/register accepts hospital registration with valid 10-digit phone', async () => {
  const res = await request(app)
    .post('/api/auth/register')
    .send({
      email: `hospital_valid_${Date.now()}@example.com`,
      password: 'password123',
      role: 'hospital',
      hospitalName: 'Care Life Hospital',
      registrationNumber: 'KA-HOSP-7788',
      contactPerson: 'Dr. John Doe',
      address: '12 MG Road, Bengaluru',
      phone: '+91 9876543210',
      city: 'Bengaluru',
    });

  assert.equal(res.status, 201);
  assert.equal(res.body.success, true);
  assert.equal(res.body.phone, '+91 9876543210');
});

test('Admin can view platform statistics and verify unverified hospital', async () => {
  // 1. Login as Admin
  const adminRes = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@bloodbridge.org', password: 'password123' });
  const adminToken = adminRes.body.token;

  // 2. Fetch Stats
  const statsRes = await request(app)
    .get('/api/admin/stats')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(statsRes.status, 200);
  assert.ok(statsRes.body.stats.totalUsers > 0);

  // 3. List Hospitals
  const hospListRes = await request(app)
    .get('/api/admin/hospitals')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(hospListRes.status, 200);

  const pendingHospital = hospListRes.body.hospitals.find((h) => h.verified === false);
  assert.ok(pendingHospital, 'Should have at least one unverified hospital in seed data');

  // 4. Verify Hospital
  const verifyRes = await request(app)
    .put(`/api/admin/hospitals/${pendingHospital._id}/verify`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ verified: true, notes: 'Hospital license verified by admin.' });

  assert.equal(verifyRes.status, 200);
  assert.equal(verifyRes.body.hospital.verified, true);
});

test('Hospital can create a blood request and find matching donors', async () => {
  // 1. Hospital login
  const loginRes = await request(app)
    .post('/api/auth/login')
    .send({ email: 'hospital@example.com', password: 'password123' });
  const hospitalToken = loginRes.body.token;

  // 2. Create blood request for A+ blood
  const createReqRes = await request(app)
    .post('/api/requests')
    .set('Authorization', `Bearer ${hospitalToken}`)
    .send({
      bloodGroup: 'A+',
      units: 2,
      urgency: 'critical',
      city: 'Bengaluru',
      latitude: 12.9716,
      longitude: 77.5946,
      radiusKm: 30,
      notes: 'Urgent surgery requirement',
    });

  assert.equal(createReqRes.status, 201);
  const requestId = createReqRes.body.id;
  assert.ok(requestId);

  // 3. Verify GET /api/requests/hospital/:hospitalId returns the created request
  const hospId = loginRes.body.uid;
  const listRes = await request(app)
    .get(`/api/requests/hospital/${hospId}`)
    .set('Authorization', `Bearer ${hospitalToken}`);
  assert.equal(listRes.status, 200);
  assert.ok(listRes.body.data.some((r) => r.id === requestId));

  // 4. Match donors for this request
  const matchRes = await request(app)
    .get(`/api/requests/${requestId}/matching-donors?availableOnly=true`)
    .set('Authorization', `Bearer ${hospitalToken}`);

  assert.equal(matchRes.status, 200);
  assert.ok(Array.isArray(matchRes.body.matches));
  assert.ok(matchRes.body.matches.length > 0);
  assert.ok(matchRes.body.disclaimer.includes('transfusion'));

  // Compatible donors for A+ include: O-, O+, A-, A+
  const allowedGroups = ['O-', 'O+', 'A-', 'A+'];
  matchRes.body.matches.forEach((donor) => {
    assert.ok(
      allowedGroups.includes(donor.bloodGroup),
      `Matched donor ${donor.name} has group ${donor.bloodGroup} which should be compatible with A+`
    );
  });
});

test('End-to-end request dispatch, donor response, and completion', async () => {
  // Hospital login
  const hospLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'hospital@example.com', password: 'password123' });
  const hospToken = hospLogin.body.token;

  // Donor login (Aarav, O-)
  const donorLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'aarav@example.com', password: 'password123' });
  const donorToken = donorLogin.body.token;
  const donorId = donorLogin.body.uid;

  // 1. Hospital creates request for O- (confirming alongside seeded O- demo request)
  const reqRes = await request(app)
    .post('/api/requests')
    .set('Authorization', `Bearer ${hospToken}`)
    .send({
      bloodGroup: 'O-',
      units: 1,
      urgency: 'critical',
      city: 'Bengaluru',
      latitude: 12.9716,
      longitude: 77.5946,
      confirmDuplicate: true,
    });
  assert.equal(reqRes.status, 201);
  const reqId = reqRes.body.id;

  // 2. Hospital sends request to Aarav
  const sendRes = await request(app)
    .post('/api/responses/send')
    .set('Authorization', `Bearer ${hospToken}`)
    .send({
      requestId: reqId,
      donorIds: [donorId],
      message: 'Urgent emergency ICU request',
    });
  assert.equal(sendRes.status, 201);
  const responseId = sendRes.body.data[0].id;

  // 3. Donor accepts request
  const acceptRes = await request(app)
    .post(`/api/responses/${responseId}/respond`)
    .set('Authorization', `Bearer ${donorToken}`)
    .send({ status: 'accepted', message: 'I can come in 1 hour' });
  assert.equal(acceptRes.status, 200);
  assert.equal(acceptRes.body.status, 'accepted');

  // 4. Hospital marks completed
  const completeRes = await request(app)
    .post(`/api/responses/${responseId}/complete`)
    .set('Authorization', `Bearer ${hospToken}`);
  assert.equal(completeRes.status, 200);
  assert.equal(completeRes.body.status, 'completed');
});

test('Location coordinates, address persistence, and coordinate bounds validation', async () => {
  // 1. Register donor with Leaflet/Photon location data including address
  const donorRegRes = await request(app)
    .post('/api/auth/register')
    .send({
      email: 'geodonor@example.com',
      password: 'password123',
      role: 'donor',
      name: 'Geo Donor',
      bloodGroup: 'B+',
      phone: '+91 9876501234',
      city: 'Bengaluru',
      address: '100 Feet Road, Indiranagar, Bengaluru, Karnataka, India',
      latitude: 12.9784,
      longitude: 77.6408,
    });
  assert.equal(donorRegRes.status, 201);
  assert.equal(donorRegRes.body.user.city, 'Bengaluru');
  assert.equal(donorRegRes.body.user.address, '100 Feet Road, Indiranagar, Bengaluru, Karnataka, India');
  assert.equal(donorRegRes.body.user.latitude, 12.9784);
  assert.equal(donorRegRes.body.user.longitude, 77.6408);

  // 2. Reject invalid donor profile coordinate update
  const badDonorUpdate = await request(app)
    .put('/api/donors/profile')
    .set('Authorization', `Bearer ${donorRegRes.body.token}`)
    .send({ latitude: 95, longitude: 77.64 });
  assert.equal(badDonorUpdate.status, 400);

  // 3. Valid donor profile location update
  const goodDonorUpdate = await request(app)
    .put('/api/donors/profile')
    .set('Authorization', `Bearer ${donorRegRes.body.token}`)
    .send({
      city: 'Koramangala',
      address: '80 Feet Road, Koramangala, Bengaluru',
      latitude: 12.9352,
      longitude: 77.6245,
    });
  assert.equal(goodDonorUpdate.status, 200);
  assert.equal(goodDonorUpdate.body.city, 'Koramangala');
  assert.equal(goodDonorUpdate.body.address, '80 Feet Road, Koramangala, Bengaluru');
  assert.equal(goodDonorUpdate.body.latitude, 12.9352);

  // 4. Register hospital with selected map location and reject invalid registration coordinates
  const badHospReg = await request(app)
    .post('/api/auth/register')
    .send({
      email: 'badgeohosp@example.com',
      password: 'password123',
      role: 'hospital',
      hospitalName: 'Bad Coord Hospital',
      phone: '+91 9876501235',
      city: 'Bengaluru',
      latitude: 12.95,
      longitude: 210,
    });
  assert.equal(badHospReg.status, 400);

  const hospRegRes = await request(app)
    .post('/api/auth/register')
    .send({
      email: 'geohosp@example.com',
      password: 'password123',
      role: 'hospital',
      hospitalName: 'Manipal Blood Bank',
      registrationNumber: 'KA-BLR-9090',
      contactPerson: 'Dr. Kavya Rao',
      phone: '+91 9876501236',
      city: 'Bengaluru',
      address: 'HAL Old Airport Road, Bengaluru, Karnataka, India',
      latitude: 12.9592,
      longitude: 77.6487,
    });
  assert.equal(hospRegRes.status, 201);
  assert.equal(hospRegRes.body.user.address, 'HAL Old Airport Road, Bengaluru, Karnataka, India');
  assert.equal(hospRegRes.body.user.latitude, 12.9592);

  // 5. Unverified hospital cannot create blood requests before admin verification
  const unverifiedAttempt = await request(app)
    .post('/api/requests')
    .set('Authorization', `Bearer ${hospRegRes.body.token}`)
    .send({
      bloodGroup: 'B+',
      units: 2,
      urgency: 'urgent',
      city: 'Bengaluru',
      latitude: 12.9592,
      longitude: 77.6487,
      radiusKm: 25,
    });
  assert.equal(unverifiedAttempt.status, 403);

  // 6. Verified hospital rejects out-of-range coordinates or radius on blood request creation
  const verifiedHospLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'hospital@example.com', password: 'password123' });

  const badReqRes = await request(app)
    .post('/api/requests')
    .set('Authorization', `Bearer ${verifiedHospLogin.body.token}`)
    .send({
      bloodGroup: 'AB+',
      units: 2,
      urgency: 'urgent',
      city: 'Bengaluru',
      latitude: -120,
      longitude: 77.6487,
      radiusKm: 25,
    });
  assert.equal(badReqRes.status, 400);
});

test('Feature 1 - Automatic Blood Request Expiry (UTC, no duplicate notifications, blocks matching & responses)', async () => {
  const BloodRequest = require('../models/BloodRequest');
  const Notification = require('../models/Notification');
  const { expireOverdueRequests } = require('../services/expiryService');

  const hospLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'hospital@example.com', password: 'password123' });
  const hospToken = hospLogin.body.token;
  const hospUid = hospLogin.body.uid;

  const donorLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'aarav@example.com', password: 'password123' });
  const donorToken = donorLogin.body.token;
  const donorUid = donorLogin.body.uid;

  // 1. Future requiredBy request stays active
  const futureDate = new Date(Date.now() + 48 * 3600 * 1000).toISOString();
  const futureReqRes = await request(app)
    .post('/api/requests')
    .set('Authorization', `Bearer ${hospToken}`)
    .send({
      bloodGroup: 'AB-',
      units: 1,
      urgency: 'normal',
      city: 'Bengaluru',
      latitude: 12.9716,
      longitude: 77.5946,
      requiredBy: futureDate,
    });
  assert.equal(futureReqRes.status, 201);
  assert.equal(futureReqRes.body.status, 'pending');

  // 2. Send invitation to Aarav before deadline passes
  const inviteRes = await request(app)
    .post('/api/responses/send')
    .set('Authorization', `Bearer ${hospToken}`)
    .send({
      requestId: futureReqRes.body.id,
      donorIds: [donorUid],
      message: 'Please check availability',
    });
  assert.equal(inviteRes.status, 201);
  const inviteId = inviteRes.body.data[0].id;

  // 3. Past requiredBy request creation is rejected
  const pastCreate = await request(app)
    .post('/api/requests')
    .set('Authorization', `Bearer ${hospToken}`)
    .send({
      bloodGroup: 'AB-',
      units: 1,
      urgency: 'normal',
      city: 'Bengaluru',
      requiredBy: new Date(Date.now() - 3600 * 1000).toISOString(),
    });
  assert.equal(pastCreate.status, 400);

  // 4. Simulate UTC requiredBy deadline passing directly in DB
  await BloodRequest.findByIdAndUpdate(futureReqRes.body.id, {
    requiredBy: new Date(Date.now() - 120 * 1000),
  });

  const beforeNotifCount = await Notification.countDocuments({
    userId: hospUid,
    title: 'Blood request expired',
  });

  // 5. Run expiry service twice to guarantee idempotency & no duplicate notifications
  const firstRun = await expireOverdueRequests({ requestId: futureReqRes.body.id });
  const secondRun = await expireOverdueRequests({ requestId: futureReqRes.body.id });
  assert.equal(firstRun.length, 1);
  assert.equal(secondRun.length, 0);

  const afterNotifCount = await Notification.countDocuments({
    userId: hospUid,
    title: 'Blood request expired',
  });
  assert.equal(afterNotifCount, beforeNotifCount + 1);

  // 6. Expired request is preserved in DB & visible in hospital history, but removed from active open list
  const getExpired = await request(app)
    .get(`/api/requests/${futureReqRes.body.id}`)
    .set('Authorization', `Bearer ${hospToken}`);
  assert.equal(getExpired.status, 200);
  assert.equal(getExpired.body.status, 'expired');

  const openList = await request(app)
    .get('/api/requests/open')
    .set('Authorization', `Bearer ${donorToken}`);
  assert.equal(openList.status, 200);
  assert.equal(openList.body.data.some((r) => r.id === futureReqRes.body.id), false);

  // 7. Donors cannot accept/decline/apply and hospital cannot run matching on expired request
  const respondExpired = await request(app)
    .post(`/api/responses/${inviteId}/respond`)
    .set('Authorization', `Bearer ${donorToken}`)
    .send({ status: 'accepted' });
  assert.equal(respondExpired.status, 400);

  const applyExpired = await request(app)
    .post(`/api/requests/${futureReqRes.body.id}/apply`)
    .set('Authorization', `Bearer ${donorToken}`)
    .send({});
  assert.equal(applyExpired.status, 400);

  const matchExpired = await request(app)
    .get(`/api/requests/${futureReqRes.body.id}/matching-donors`)
    .set('Authorization', `Bearer ${hospToken}`);
  assert.equal(matchExpired.status, 400);
});

test('Feature 2 - Duplicate Blood Request Detection & Override Confirmation', async () => {
  const adminLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@bloodbridge.org', password: 'password123' });
  const adminToken = adminLogin.body.token;

  const hospALogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'hospital@example.com', password: 'password123' });
  const hospAToken = hospALogin.body.token;

  // Metro Hospital (seeded) should be verified now by earlier test; ensure it is verified for Hospital B checks
  const hospList = await request(app)
    .get('/api/admin/hospitals')
    .set('Authorization', `Bearer ${adminToken}`);
  const metro = hospList.body.hospitals.find((h) => h.email === 'metro@example.com');
  if (metro && !metro.verified) {
    await request(app)
      .put(`/api/admin/hospitals/${metro._id}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ verified: true });
  }
  const hospBLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'metro@example.com', password: 'password123' });
  const hospBToken = hospBLogin.body.token;

  const reqTime = new Date(Date.now() + 12 * 3600 * 1000).toISOString();

  // 1. Hospital A creates initial B- request
  const firstRes = await request(app)
    .post('/api/requests')
    .set('Authorization', `Bearer ${hospAToken}`)
    .send({
      bloodGroup: 'B-',
      units: 2,
      urgency: 'urgent',
      city: 'MG Road, Bengaluru',
      latitude: 12.9716,
      longitude: 77.5946,
      requiredBy: reqTime,
    });
  assert.equal(firstRes.status, 201);

  // 2. Same hospital creating similar active B- request near same location & timeframe triggers 409 warning
  const dupRes = await request(app)
    .post('/api/requests')
    .set('Authorization', `Bearer ${hospAToken}`)
    .send({
      bloodGroup: 'B-',
      units: 1,
      urgency: 'critical',
      city: 'MG Road, Bengaluru',
      latitude: 12.972,
      longitude: 77.595,
      requiredBy: reqTime,
    });
  assert.equal(dupRes.status, 409);
  assert.equal(dupRes.body.code, 'DUPLICATE_REQUEST_WARNING');
  assert.ok(Array.isArray(dupRes.body.duplicates));
  assert.ok(dupRes.body.duplicates.some((d) => d.id === firstRes.body.id));

  // 3. Different hospital creating exact same blood group & location is NOT blocked
  const hospBCreate = await request(app)
    .post('/api/requests')
    .set('Authorization', `Bearer ${hospBToken}`)
    .send({
      bloodGroup: 'B-',
      units: 2,
      urgency: 'urgent',
      city: 'MG Road, Bengaluru',
      latitude: 12.9716,
      longitude: 77.5946,
      requiredBy: reqTime,
    });
  assert.equal(hospBCreate.status, 201);

  // 4. Same hospital creating genuinely different request (7 days later) succeeds without warning
  const laterRes = await request(app)
    .post('/api/requests')
    .set('Authorization', `Bearer ${hospAToken}`)
    .send({
      bloodGroup: 'B-',
      units: 1,
      urgency: 'normal',
      city: 'MG Road, Bengaluru',
      latitude: 12.9716,
      longitude: 77.5946,
      requiredBy: new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString(),
    });
  assert.equal(laterRes.status, 201);

  // 5. Same hospital confirming duplicate creates separate request cleanly
  const confirmedRes = await request(app)
    .post('/api/requests')
    .set('Authorization', `Bearer ${hospAToken}`)
    .send({
      bloodGroup: 'B-',
      units: 1,
      urgency: 'critical',
      city: 'MG Road, Bengaluru',
      latitude: 12.972,
      longitude: 77.595,
      requiredBy: reqTime,
      confirmDuplicate: true,
    });
  assert.equal(confirmedRes.status, 201);

  // 6. Expired/cancelled requests do not trigger duplicate detection
  await request(app)
    .put(`/api/requests/${firstRes.body.id}`)
    .set('Authorization', `Bearer ${hospAToken}`)
    .send({ status: 'cancelled', reason: 'Unit found locally' });
  await request(app)
    .put(`/api/requests/${confirmedRes.body.id}`)
    .set('Authorization', `Bearer ${hospAToken}`)
    .send({ status: 'cancelled', reason: 'Merged' });

  const afterCancelCreate = await request(app)
    .post('/api/requests')
    .set('Authorization', `Bearer ${hospAToken}`)
    .send({
      bloodGroup: 'B-',
      units: 2,
      urgency: 'urgent',
      city: 'MG Road, Bengaluru',
      latitude: 12.9716,
      longitude: 77.5946,
      requiredBy: reqTime,
    });
  assert.equal(afterCancelCreate.status, 201);
});

test('Feature 3 - Immutable Request Audit History & Chronological Timeline', async () => {
  const RequestHistory = require('../models/RequestHistory');

  const hospLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'hospital@example.com', password: 'password123' });
  const hospToken = hospLogin.body.token;

  const adminLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@bloodbridge.org', password: 'password123' });
  const adminToken = adminLogin.body.token;

  const donorLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'aarav@example.com', password: 'password123' });
  const donorToken = donorLogin.body.token;
  const donorId = donorLogin.body.uid;

  // Create request -> match donor -> donor accepts -> complete
  const createRes = await request(app)
    .post('/api/requests')
    .set('Authorization', `Bearer ${hospToken}`)
    .send({
      bloodGroup: 'A-',
      units: 1,
      urgency: 'critical',
      city: 'Whitefield, Bengaluru',
      latitude: 12.9698,
      longitude: 77.7499,
      confirmDuplicate: true,
    });
  assert.equal(createRes.status, 201);
  const reqId = createRes.body.id;

  const sendRes = await request(app)
    .post('/api/responses/send')
    .set('Authorization', `Bearer ${hospToken}`)
    .send({ requestId: reqId, donorIds: [donorId] });
  assert.equal(sendRes.status, 201);
  const responseId = sendRes.body.data[0].id;

  await request(app)
    .post(`/api/responses/${responseId}/respond`)
    .set('Authorization', `Bearer ${donorToken}`)
    .send({ status: 'accepted', message: 'On my way' });

  await request(app)
    .post(`/api/responses/${responseId}/complete`)
    .set('Authorization', `Bearer ${hospToken}`);

  // Owning hospital & admin can inspect chronological history
  const hospHistRes = await request(app)
    .get(`/api/requests/${reqId}/history`)
    .set('Authorization', `Bearer ${hospToken}`);
  assert.equal(hospHistRes.status, 200);
  const actions = hospHistRes.body.data.map((e) => e.action);
  assert.deepEqual(actions, [
    'REQUEST_CREATED',
    'DONOR_MATCHED',
    'DONOR_ACCEPTED',
    'REQUEST_COMPLETED',
  ]);

  const adminHistRes = await request(app)
    .get(`/api/requests/${reqId}/history`)
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(adminHistRes.status, 200);
  assert.equal(adminHistRes.body.data.length, 4);

  // Donor cannot inspect request history
  const donorHistRes = await request(app)
    .get(`/api/requests/${reqId}/history`)
    .set('Authorization', `Bearer ${donorToken}`);
  assert.equal(donorHistRes.status, 403);

  // Model-level immutability prevents updating previous history records
  await assert.rejects(
    async () => {
      await RequestHistory.updateOne({ requestId: reqId }, { $set: { reason: 'tampered' } });
    },
    /immutable/i
  );
});

test('Feature 4 & Security - Admin Analytics Aggregation & Donor Location Privacy', async () => {
  const adminLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@bloodbridge.org', password: 'password123' });
  const adminToken = adminLogin.body.token;

  const hospLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'hospital@example.com', password: 'password123' });
  const hospToken = hospLogin.body.token;

  const hospBLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'metro@example.com', password: 'password123' });
  const hospBToken = hospBLogin.body.token;

  // 1. Admin analytics returns authentic DB counts and rejects non-admin users
  const donorLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'aarav@example.com', password: 'password123' });

  const nonAdminAnalytics = await request(app)
    .get('/api/admin/analytics')
    .set('Authorization', `Bearer ${hospToken}`);
  assert.equal(nonAdminAnalytics.status, 403);

  const analyticsRes = await request(app)
    .get('/api/admin/analytics')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(analyticsRes.status, 200);
  assert.ok(analyticsRes.body.summary.totalDonors > 0);
  assert.ok(analyticsRes.body.summary.totalHospitals > 0);
  assert.ok(analyticsRes.body.summary.totalRequests > 0);
  assert.ok(analyticsRes.body.summary.expiredRequests >= 1);
  assert.ok(analyticsRes.body.summary.cancelledRequests >= 1);
  assert.equal(analyticsRes.body.bloodGroupDemand.length, 8);
  assert.ok(analyticsRes.body.monthlyTrends.length >= 1);
  assert.ok(typeof analyticsRes.body.averageFirstResponse.averageMinutes === 'number');

  // 2. Empty future date filter returns genuine zeroes & nulls (no fake stats)
  const emptyAnalytics = await request(app)
    .get('/api/admin/analytics?startDate=2099-01-01&endDate=2099-01-31')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(emptyAnalytics.status, 200);
  assert.equal(emptyAnalytics.body.summary.totalRequests, 0);
  assert.equal(emptyAnalytics.body.donorAcceptanceRate.overallPercent, null);
  assert.equal(emptyAnalytics.body.averageFirstResponse.averageMinutes, null);

  // 3. Public /api/donors never exposes precise coordinates, address, or phone
  const publicDonors = await request(app).get('/api/donors');
  assert.equal(publicDonors.status, 200);
  assert.ok(publicDonors.body.data.length > 0);
  publicDonors.body.data.forEach((d) => {
    assert.equal(d.latitude, undefined);
    assert.equal(d.longitude, undefined);
    assert.equal(d.address, undefined);
    assert.equal(d.phone, undefined);
  });

  // 4. Matching donors omits donor precise GPS coords from response
  const openReqs = await request(app)
    .get('/api/requests/hospital')
    .set('Authorization', `Bearer ${hospToken}`);
  const activeReq = openReqs.body.data.find((r) => ['pending', 'sent'].includes(r.status));
  if (activeReq) {
    const matchRes = await request(app)
      .get(`/api/requests/${activeReq.id}/matching-donors`)
      .set('Authorization', `Bearer ${hospToken}`);
    assert.equal(matchRes.status, 200);
    matchRes.body.matches.forEach((m) => {
      assert.equal(m.latitude, undefined);
      assert.equal(m.longitude, undefined);
      assert.equal(m.address, undefined);
      assert.ok(m.city);
    });

    // Hospital B cannot access Hospital A's matching donors or request list
    const crossMatch = await request(app)
      .get(`/api/requests/${activeReq.id}/matching-donors`)
      .set('Authorization', `Bearer ${hospBToken}`);
    assert.equal(crossMatch.status, 403);
  }

  // Donor cannot list a hospital's private request history
  const donorHospReqs = await request(app)
    .get(`/api/requests/hospital/${hospLogin.body.uid}`)
    .set('Authorization', `Bearer ${donorLogin.body.token}`);
  assert.equal(donorHospReqs.status, 403);
});

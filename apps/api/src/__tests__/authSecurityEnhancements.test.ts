import crypto from 'crypto';
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import * as OTPAuth from 'otpauth';
import { app } from '../index.js';
import { runSeed } from '../scripts/seed.js';
import { User } from '../models/User.js';
import { Role } from '../models/Role.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { MfaChallenge } from '../models/MfaChallenge.js';
import { PasskeyCredential } from '../models/PasskeyCredential.js';
import { LoginActivity } from '../models/LoginActivity.js';
import { SecurityNotification } from '../models/SecurityNotification.js';
import { AuditLog } from '../models/AuditLog.js';
import { hashPassword } from '../utils/password.js';
import { resetRateLimits } from '../middleware/rateLimiter.js';

let mongoServer: MongoMemoryServer;

/**
 * Minimal CBOR encoder for test WebAuthn packed/none attestation & COSE EC2 P-256 key.
 */
function encodeCborMap(entries: Array<[number | string, any]>): Buffer {
  const parts: Buffer[] = [];
  const pushHead = (majorType: number, len: number) => {
    if (len < 24) {
      parts.push(Buffer.from([(majorType << 5) | len]));
    } else if (len < 256) {
      parts.push(Buffer.from([(majorType << 5) | 24, len]));
    } else {
      const b = Buffer.alloc(3);
      b[0] = (majorType << 5) | 25;
      b.writeUInt16BE(len, 1);
      parts.push(b);
    }
  };
  const encodeVal = (v: any): void => {
    if (typeof v === 'number') {
      if (v >= 0) {
        pushHead(0, v);
      } else {
        pushHead(1, -1 - v);
      }
    } else if (typeof v === 'string') {
      const buf = Buffer.from(v, 'utf8');
      pushHead(3, buf.length);
      parts.push(buf);
    } else if (Buffer.isBuffer(v) || v instanceof Uint8Array) {
      const buf = Buffer.from(v);
      pushHead(2, buf.length);
      parts.push(buf);
    } else if (Array.isArray(v)) {
      pushHead(4, v.length);
      v.forEach(encodeVal);
    } else if (v && typeof v === 'object') {
      const keys = Object.keys(v);
      pushHead(5, keys.length);
      for (const k of keys) {
        encodeVal(k);
        encodeVal(v[k]);
      }
    }
  };
  pushHead(5, entries.length);
  for (const [k, v] of entries) {
    encodeVal(k);
    encodeVal(v);
  }
  return Buffer.concat(parts);
}

function buildTestWebAuthnKeypair() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const jwk = publicKey.export({ format: 'jwk' }) as { x: string; y: string };
  const xBuf = Buffer.from(jwk.x, 'base64url');
  const yBuf = Buffer.from(jwk.y, 'base64url');

  // COSE EC2 Key: {1: 2 (EC2), 3: -7 (ES256), -1: 1 (P-256), -2: x, -3: y}
  const coseKey = encodeCborMap([
    [1, 2],
    [3, -7],
    [-1, 1],
    [-2, xBuf],
    [-3, yBuf],
  ]);

  const credentialId = crypto.randomBytes(32);
  return { privateKey, coseKey, credentialId };
}

function buildRegistrationPayload(
  challenge: string,
  origin: string,
  rpId: string,
  keypair: ReturnType<typeof buildTestWebAuthnKeypair>
) {
  const clientDataJSON = Buffer.from(
    JSON.stringify({
      type: 'webauthn.create',
      challenge,
      origin,
      crossOrigin: false,
    }),
    'utf8'
  );

  const rpIdHash = crypto.createHash('sha256').update(rpId).digest();
  const flags = Buffer.from([0x45]); // UP (0x01) + UV (0x04) + AT (0x40)
  const signCount = Buffer.alloc(4);
  signCount.writeUInt32BE(0, 0);
  const aaguid = Buffer.alloc(16);
  const credIdLen = Buffer.alloc(2);
  credIdLen.writeUInt16BE(keypair.credentialId.length, 0);

  const authData = Buffer.concat([
    rpIdHash,
    flags,
    signCount,
    aaguid,
    credIdLen,
    keypair.credentialId,
    keypair.coseKey,
  ]);

  const attestationObject = encodeCborMap([
    ['fmt', 'none'],
    ['attStmt', {}],
    ['authData', authData],
  ]);

  const idB64 = keypair.credentialId.toString('base64url');
  return {
    id: idB64,
    rawId: idB64,
    type: 'public-key',
    response: {
      clientDataJSON: clientDataJSON.toString('base64url'),
      attestationObject: attestationObject.toString('base64url'),
      transports: ['internal'],
    },
    clientExtensionResults: {},
    authenticatorAttachment: 'platform',
  };
}

function buildAuthenticationPayload(
  challenge: string,
  origin: string,
  rpId: string,
  keypair: ReturnType<typeof buildTestWebAuthnKeypair>,
  counter: number
) {
  const clientDataJSON = Buffer.from(
    JSON.stringify({
      type: 'webauthn.get',
      challenge,
      origin,
      crossOrigin: false,
    }),
    'utf8'
  );

  const rpIdHash = crypto.createHash('sha256').update(rpId).digest();
  const flags = Buffer.from([0x05]); // UP + UV
  const signCount = Buffer.alloc(4);
  signCount.writeUInt32BE(counter, 0);
  const authenticatorData = Buffer.concat([rpIdHash, flags, signCount]);

  const clientDataHash = crypto.createHash('sha256').update(clientDataJSON).digest();
  const signedData = Buffer.concat([authenticatorData, clientDataHash]);
  const signature = crypto.sign('sha256', signedData, keypair.privateKey);

  const idB64 = keypair.credentialId.toString('base64url');
  return {
    id: idB64,
    rawId: idB64,
    type: 'public-key',
    response: {
      clientDataJSON: clientDataJSON.toString('base64url'),
      authenticatorData: authenticatorData.toString('base64url'),
      signature: signature.toString('base64url'),
    },
    clientExtensionResults: {},
    authenticatorAttachment: 'platform',
  };
}

function extractRefreshCookie(headers: Record<string, any>): { rawHeader: string; token: string } {
  const cookies = headers['set-cookie'];
  const list = Array.isArray(cookies) ? cookies : cookies ? [cookies] : [];
  const rawHeader = list.find((c: string) => c.startsWith('refreshToken=')) || '';
  const match = rawHeader.match(/refreshToken=([^;]+)/);
  return { rawHeader, token: match ? match[1] : '' };
}

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  await runSeed('AdminP@ssw0rd2026!');
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

beforeEach(() => {
  resetRateLimits();
});

describe('SentinelX Login Security, MFA, Passkeys & Session Management Suite', () => {
  it('supports full TOTP MFA setup, login challenge, invalid OTP rejection, replay defense, and recovery code sign-in', async () => {
    const analystRole = await Role.findOne({ name: 'SECURITY_ANALYST' });
    await User.create({
      username: 'mfa_analyst',
      email: 'mfa_analyst@sentinelx.local',
      password_hash: await hashPassword('MfaP@ssw0rd2026!'),
      role_id: analystRole!._id,
      status: 'ACTIVE',
      profile: { first_name: 'Maya', last_name: 'Lin' },
    });

    // 1. Login before MFA enabled -> immediate session
    const initialLogin = await request(app)
      .post('/api/v1/auth/login')
      .set('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0')
      .send({ username: 'mfa_analyst@sentinelx.local', password: 'MfaP@ssw0rd2026!' });

    expect(initialLogin.status).toBe(200);
    const accessToken = initialLogin.body.data.access_token;

    // 2. Initiate TOTP setup
    const setupRes = await request(app)
      .post('/api/v1/auth/mfa/setup')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(setupRes.status).toBe(200);
    expect(setupRes.body.data.otpauth_uri).toContain('otpauth://totp/');
    const manualSecret: string = setupRes.body.data.manual_secret;

    const totp = new OTPAuth.TOTP({
      issuer: 'SentinelX SOC',
      label: 'mfa_analyst@sentinelx.local',
      algorithm: 'SHA1',
      digits: 6,
      period: 30,
      secret: OTPAuth.Secret.fromBase32(manualSecret),
    });

    // 3. Reject invalid code on enable
    const badEnable = await request(app)
      .post('/api/v1/auth/mfa/enable')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ code: '000000' });
    expect(badEnable.status).toBe(401);

    // 4. Enable with valid TOTP code and receive 8 recovery codes
    const enableCode = totp.generate();
    const enableRes = await request(app)
      .post('/api/v1/auth/mfa/enable')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ code: enableCode });
    expect(enableRes.status).toBe(200);
    expect(enableRes.body.data.enabled).toBe(true);
    expect(enableRes.body.data.recovery_codes).toHaveLength(8);
    const recoveryCodes: string[] = enableRes.body.data.recovery_codes;

    // 5. Login now returns MFA challenge without issuing tokens yet
    const mfaChallengeRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ username: 'mfa_analyst', password: 'MfaP@ssw0rd2026!', remember_me: false });
    expect(mfaChallengeRes.status).toBe(200);
    expect(mfaChallengeRes.body.data.mfa_required).toBe(true);
    expect(mfaChallengeRes.body.data.mfa_token).toBeDefined();
    expect(mfaChallengeRes.body.data.access_token).toBeUndefined();
    expect(mfaChallengeRes.headers['set-cookie']).toBeUndefined();

    const mfaToken = mfaChallengeRes.body.data.mfa_token;

    // 6. Reject wrong OTP
    const badOtp = await request(app)
      .post('/api/v1/auth/mfa/verify')
      .send({ mfa_token: mfaToken, code: '999999', mode: 'totp' });
    expect(badOtp.status).toBe(401);
    expect(badOtp.body.error.code).toBe('INVALID_MFA_CODE');

    // 7. Reject already-used TOTP code from same 30s step (replay protection)
    const replayOtp = await request(app)
      .post('/api/v1/auth/mfa/verify')
      .send({ mfa_token: mfaToken, code: enableCode, mode: 'totp' });
    expect(replayOtp.status).toBe(401);

    // 8. Complete MFA using a single-use recovery code (with remember_me: false preserved!)
    const recoveryRes = await request(app)
      .post('/api/v1/auth/mfa/verify')
      .send({ mfa_token: mfaToken, code: recoveryCodes[0], mode: 'recovery_code' });
    expect(recoveryRes.status).toBe(200);
    expect(recoveryRes.body.data.access_token).toBeDefined();
    expect(recoveryRes.body.data.remember_me).toBe(false);

    // Session cookie when remember_me=false must omit Max-Age
    const cookieInfo = extractRefreshCookie(recoveryRes.headers);
    expect(cookieInfo.rawHeader).toContain('HttpOnly');
    expect(cookieInfo.rawHeader).not.toContain('Max-Age=');

    // 9. Reusing consumed mfa_token fails
    const reusedChallenge = await request(app)
      .post('/api/v1/auth/mfa/verify')
      .send({ mfa_token: mfaToken, code: recoveryCodes[1], mode: 'recovery_code' });
    expect(reusedChallenge.status).toBe(401);
    expect(reusedChallenge.body.error.code).toBe('MFA_CHALLENGE_EXPIRED');

    // 10. Expired MFA challenge fails cleanly
    const mfaChallenge2 = await request(app)
      .post('/api/v1/auth/login')
      .send({ username: 'mfa_analyst', password: 'MfaP@ssw0rd2026!' });
    const expiredToken = mfaChallenge2.body.data.mfa_token;
    await MfaChallenge.updateOne(
      { challenge_id: expiredToken },
      { $set: { expires_at: new Date(Date.now() - 1000) } }
    );
    const expiredRes = await request(app)
      .post('/api/v1/auth/mfa/verify')
      .send({ mfa_token: expiredToken, code: recoveryCodes[1], mode: 'recovery_code' });
    expect(expiredRes.status).toBe(401);
    expect(expiredRes.body.error.code).toBe('MFA_CHALLENGE_EXPIRED');

    // 11. Verify RECOVERY_CODE_USED security notification was created
    const mfaUser = await User.findOne({ username: 'mfa_analyst' });
    const alerts = await SecurityNotification.find({ user_id: mfaUser!._id }).lean();
    expect(alerts.some((a) => a.event_type === 'MFA_ENABLED')).toBe(true);
    expect(alerts.some((a) => a.event_type === 'RECOVERY_CODE_USED')).toBe(true);

    // 12. Disable MFA using password verification
    const disableRes = await request(app)
      .post('/api/v1/auth/mfa/disable')
      .set('Authorization', `Bearer ${recoveryRes.body.data.access_token}`)
      .send({ password: 'MfaP@ssw0rd2026!' });
    expect(disableRes.status).toBe(200);
    expect(disableRes.body.data.enabled).toBe(false);
  });

  it('supports end-to-end WebAuthn passkey registration, passwordless authentication, and revocation', async () => {
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ username: 'admin', password: 'AdminP@ssw0rd2026!' });
    expect(loginRes.status).toBe(200);
    const token = loginRes.body.data.access_token;

    // 1. Request registration options from localhost origin
    const regOptsRes = await request(app)
      .post('/api/v1/auth/passkeys/register/options')
      .set('Origin', 'http://localhost:5173')
      .set('Authorization', `Bearer ${token}`);
    expect(regOptsRes.status).toBe(200);
    expect(regOptsRes.body.data.options.challenge).toBeDefined();
    expect(regOptsRes.body.data.options.rp.id).toBe('localhost');

    const keypair = buildTestWebAuthnKeypair();
    const regPayload = buildRegistrationPayload(
      regOptsRes.body.data.options.challenge,
      'http://localhost:5173',
      'localhost',
      keypair
    );

    // 2. Verify registration
    const regVerifyRes = await request(app)
      .post('/api/v1/auth/passkeys/register/verify')
      .set('Origin', 'http://localhost:5173')
      .set('Authorization', `Bearer ${token}`)
      .send({
        challenge_token: regOptsRes.body.data.challenge_token,
        name: 'Windows Hello Test Key',
        response: regPayload,
      });
    expect(regVerifyRes.status).toBe(201);
    expect(regVerifyRes.body.data.passkey.name).toBe('Windows Hello Test Key');
    const passkeyId = regVerifyRes.body.data.passkey.id;

    // 3. List passkeys
    const listRes = await request(app)
      .get('/api/v1/auth/passkeys')
      .set('Authorization', `Bearer ${token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.passkeys.some((p: any) => p.id === passkeyId)).toBe(true);

    // 4. Authenticate passwordlessly via passkey
    const authOptsRes = await request(app)
      .post('/api/v1/auth/passkeys/authenticate/options')
      .set('Origin', 'http://localhost:5173')
      .send({ remember_me: true });
    expect(authOptsRes.status).toBe(200);

    const authPayload = buildAuthenticationPayload(
      authOptsRes.body.data.options.challenge,
      'http://localhost:5173',
      'localhost',
      keypair,
      1
    );

    const authVerifyRes = await request(app)
      .post('/api/v1/auth/passkeys/authenticate/verify')
      .set('Origin', 'http://localhost:5173')
      .send({
        challenge_token: authOptsRes.body.data.challenge_token,
        response: authPayload,
      });
    expect(authVerifyRes.status).toBe(200);
    expect(authVerifyRes.body.data.access_token).toBeDefined();
    expect(authVerifyRes.body.data.user.username).toBe('admin');

    // 5. Revoke passkey and ensure subsequent authentication fails
    const revokeRes = await request(app)
      .delete(`/api/v1/auth/passkeys/${passkeyId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(revokeRes.status).toBe(200);

    const authOpts2 = await request(app)
      .post('/api/v1/auth/passkeys/authenticate/options')
      .set('Origin', 'http://localhost:5173')
      .send({});
    const authPayload2 = buildAuthenticationPayload(
      authOpts2.body.data.options.challenge,
      'http://localhost:5173',
      'localhost',
      keypair,
      2
    );
    const failedVerify = await request(app)
      .post('/api/v1/auth/passkeys/authenticate/verify')
      .set('Origin', 'http://localhost:5173')
      .send({
        challenge_token: authOpts2.body.data.challenge_token,
        response: authPayload2,
      });
    expect(failedVerify.status).toBe(401);
    expect(failedVerify.body.error.code).toBe('PASSKEY_NOT_FOUND');

    const storedCred = await PasskeyCredential.findById(passkeyId);
    expect(storedCred?.is_revoked).toBe(true);
  });

  it('tracks device recognition, active sessions, immediate session revocation, and new-device alerts', async () => {
    const responderRole = await Role.findOne({ name: 'INCIDENT_RESPONDER' });
    await User.create({
      username: 'session_responder',
      email: 'responder@sentinelx.local',
      password_hash: await hashPassword('RespP@ssw0rd2026!'),
      role_id: responderRole!._id,
      status: 'ACTIVE',
      profile: { first_name: 'Elena', last_name: 'Vance' },
    });

    // Session 1: Chrome on Windows
    const s1 = await request(app)
      .post('/api/v1/auth/login')
      .set('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36')
      .send({ username: 'session_responder', password: 'RespP@ssw0rd2026!', remember_me: true });
    expect(s1.status).toBe(200);
    const token1 = s1.body.data.access_token;
    const cookie1 = extractRefreshCookie(s1.headers);
    expect(cookie1.rawHeader).toContain('Max-Age=');

    // Session 2: Firefox on macOS (different device -> triggers NEW_DEVICE_LOGIN alert!)
    const s2 = await request(app)
      .post('/api/v1/auth/login')
      .set('User-Agent', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) Gecko/20100101 Firefox/132.0')
      .send({ username: 'session_responder', password: 'RespP@ssw0rd2026!', remember_me: false });
    expect(s2.status).toBe(200);
    const token2 = s2.body.data.access_token;

    // List active sessions from Session 2
    const sessionsRes = await request(app)
      .get('/api/v1/auth/sessions')
      .set('Authorization', `Bearer ${token2}`);
    expect(sessionsRes.status).toBe(200);
    expect(sessionsRes.body.data.sessions).toHaveLength(2);
    const currentSession = sessionsRes.body.data.sessions.find((s: any) => s.is_current);
    const otherSession = sessionsRes.body.data.sessions.find((s: any) => !s.is_current);
    expect(currentSession.browser).toBe('Firefox');
    expect(otherSession.browser).toBe('Chrome');

    // Revoke Session 1 from Session 2 -> Session 1's access token must immediately fail!
    const revokeRes = await request(app)
      .delete(`/api/v1/auth/sessions/${otherSession.session_id}`)
      .set('Authorization', `Bearer ${token2}`);
    expect(revokeRes.status).toBe(200);

    const meWithRevokedToken = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token1}`);
    expect(meWithRevokedToken.status).toBe(401);
    expect(meWithRevokedToken.body.error.code).toBe('SESSION_REVOKED');

    // Verify login activity and new-device security alert
    const [activityRes, alertsRes] = await Promise.all([
      request(app).get('/api/v1/auth/login-activity').set('Authorization', `Bearer ${token2}`),
      request(app).get('/api/v1/auth/security-alerts').set('Authorization', `Bearer ${token2}`),
    ]);
    expect(activityRes.status).toBe(200);
    expect(activityRes.body.data.activity.length).toBeGreaterThanOrEqual(2);
    expect(alertsRes.status).toBe(200);
    expect(alertsRes.body.data.alerts.some((a: any) => a.event_type === 'NEW_DEVICE_LOGIN')).toBe(true);

    // Session fixation defense: logging in while sending an old refreshToken cookie revokes the old family
    const s3 = await request(app)
      .post('/api/v1/auth/login')
      .set('Cookie', `refreshToken=${extractRefreshCookie(s2.headers).token}`)
      .send({ username: 'session_responder', password: 'RespP@ssw0rd2026!' });
    expect(s3.status).toBe(200);
    const oldToken2StillActive = await RefreshToken.exists({
      family_id: currentSession.session_id,
      is_revoked: false,
    });
    expect(oldToken2StillActive).toBeNull();
  });

  it('enforces server-side brute-force rate limiting and handles password recovery & provider statuses', async () => {
    const analystRole = await Role.findOne({ name: 'SECURITY_ANALYST' });
    await User.create({
      username: 'ratelimit_user',
      email: 'ratelimit@sentinelx.local',
      password_hash: await hashPassword('RateP@ssw0rd2026!'),
      role_id: analystRole!._id,
      status: 'ACTIVE',
      profile: { first_name: 'Rate', last_name: 'Tester' },
    });

    // Send 12 failed attempts to trigger authRateLimiter block
    for (let i = 0; i < 12; i++) {
      await request(app)
        .post('/api/v1/auth/login')
        .send({ username: 'ratelimit_user', password: `WrongPass!${i}` });
    }

    const blockedRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ username: 'ratelimit_user', password: 'RateP@ssw0rd2026!' });
    expect(blockedRes.status).toBe(429);
    expect(blockedRes.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
    expect(blockedRes.headers['retry-after']).toBeDefined();

    // Recovery request logs audit without disclosing account existence
    const recRes = await request(app)
      .post('/api/v1/auth/recovery-request')
      .send({ identifier: 'nonexistent@sentinelx.local' });
    expect(recRes.status).toBe(200);
    expect(recRes.body.data.accepted).toBe(true);

    const recAudit = await AuditLog.findOne({ action: 'AUTH_RECOVERY_REQUESTED' });
    expect(recAudit).toBeDefined();

    // OAuth providers endpoint reports microsoft / entra status honestly
    const providersRes = await request(app).get('/api/v1/auth/oauth/providers');
    expect(providersRes.status).toBe(200);
    expect(providersRes.body.data).toHaveProperty('microsoft');
    expect(providersRes.body.data).toHaveProperty('entra');
  });
});

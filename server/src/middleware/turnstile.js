import asyncHandler from 'express-async-handler';
import { randomUUID } from 'node:crypto';

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export const requireTurnstile = (...actions) => asyncHandler(async (req, res, next) => {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  const enabled = process.env.TURNSTILE_ENABLED === 'true' || Boolean(secret);
  if (!enabled) return next();
  const unavailable = () => res.status(503).json({
    code: 'TURNSTILE_UNAVAILABLE', message: 'Security verification is unavailable. Please try again shortly.',
  });
  if (!secret) return unavailable();

  const token = req.body?.turnstileToken ?? req.body?.['cf-turnstile-response'];
  if (typeof token !== 'string' || !token.trim() || token.length > 2048) {
    return res.status(403).json({ code: 'TURNSTILE_REQUIRED', message: 'Please complete the security verification.' });
  }
  let result;
  try {
    const response = await fetch(SITEVERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret, response: token, idempotency_key: randomUUID() }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) return unavailable();
    result = await response.json();
  } catch {
    return unavailable();
  }
  if (Array.isArray(result?.['error-codes']) && result['error-codes'].some(code => ['invalid-input-secret', 'missing-input-secret', 'internal-error'].includes(code))) {
    return unavailable();
  }
  let allowedHosts;
  try {
    allowedHosts = process.env.TURNSTILE_ALLOWED_HOSTNAMES
      ? process.env.TURNSTILE_ALLOWED_HOSTNAMES.split(',').map(host => host.trim().toLowerCase()).filter(Boolean)
      : [new URL(process.env.CLIENT_URL || 'https://app.ace2examz.com').hostname.toLowerCase()];
  } catch {
    return unavailable();
  }
  if (result?.success !== true || !allowedHosts.includes(String(result.hostname).toLowerCase()) || !actions.includes(result.action)) {
    return res.status(403).json({
      code: 'TURNSTILE_INVALID', message: 'Security verification failed or expired. Please verify again.',
    });
  }
  return next();
});

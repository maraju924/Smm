import { describe, it, expect } from 'vitest';
import {
  base32Encode,
  base32Decode,
  generateTotpSecret,
  generateTotpToken,
  verifyTotpToken,
  buildOtpAuthUri,
  generateRecoveryCodes,
  hashSecretValue,
  signWebhookPayload,
  verifyWebhookSignature,
  validateUpstreamUrl,
  normalizeTransactionId,
} from '../api/lib/security';

describe('Security Library — TOTP 2FA (RFC 6238)', () => {
  it('round-trips Base32 encode and decode cleanly', () => {
    const sample = Buffer.from('Boostlagbe2FAKey!', 'utf8');
    const encoded = base32Encode(sample);
    const decoded = base32Decode(encoded);
    expect(decoded.toString('utf8')).toBe('Boostlagbe2FAKey!');
  });

  it('generates and verifies 6-digit TOTP tokens within ±1 step window', () => {
    const secret = generateTotpSecret(20);
    const now = 1766931000000;
    const token = generateTotpToken(secret, now);
    expect(token).toMatch(/^\d{6}$/);
    expect(verifyTotpToken(secret, token, 1, now)).toBe(true);
    expect(verifyTotpToken(secret, token, 1, now + 30_000)).toBe(true);
    expect(verifyTotpToken(secret, token, 1, now + 120_000)).toBe(false);
    expect(verifyTotpToken(secret, '000000', 0, now)).toBe(token === '000000');
  });

  it('builds a valid otpauth:// URI and hashed recovery codes', () => {
    const secret = generateTotpSecret(20);
    const uri = buildOtpAuthUri('admin@boostlagbe.com', secret);
    expect(uri).toContain('otpauth://totp/');
    expect(uri).toContain('issuer=Boostlagbe.com');
    const codes = generateRecoveryCodes(8);
    expect(codes).toHaveLength(8);
    expect(codes[0]).toMatch(/^[A-F0-9]{4}-[A-F0-9]{4}$/);
    expect(hashSecretValue(codes[0])).toBe(hashSecretValue(codes[0].toLowerCase()));
  });
});

describe('Security Library — Webhook HMAC & SSRF Protection', () => {
  it('signs and verifies webhook payloads using constant-time HMAC-SHA256', () => {
    const payload = JSON.stringify({ transactionId: 'ABC123456', amount: 500 });
    const secret = 'super-secret-webhook-key';
    const sig = signWebhookPayload(payload, secret);
    expect(verifyWebhookSignature(payload, sig, secret)).toBe(true);
    expect(verifyWebhookSignature(payload, `sha256=${sig}`, secret)).toBe(true);
    expect(verifyWebhookSignature(payload, 'deadbeef', secret)).toBe(false);
    expect(verifyWebhookSignature(payload + ' ', sig, secret)).toBe(false);
  });

  it('blocks SSRF targets (localhost, metadata, private RFC1918 IPs, non-HTTP)', () => {
    expect(validateUpstreamUrl('http://localhost:3000/api').valid).toBe(false);
    expect(validateUpstreamUrl('http://127.0.0.1/admin').valid).toBe(false);
    expect(validateUpstreamUrl('http://169.254.169.254/latest/meta-data/').valid).toBe(false);
    expect(validateUpstreamUrl('http://10.0.0.5/internal').valid).toBe(false);
    expect(validateUpstreamUrl('http://192.168.1.1/').valid).toBe(false);
    expect(validateUpstreamUrl('http://172.16.0.1/').valid).toBe(false);
    expect(validateUpstreamUrl('file:///etc/passwd').valid).toBe(false);
    expect(validateUpstreamUrl('https://user:pass@example.com/api').valid).toBe(false);
    expect(validateUpstreamUrl('https://justanotherpanel.com/api/v2').valid).toBe(true);
  });

  it('normalizes transaction IDs safely', () => {
    expect(normalizeTransactionId('  ab-123!@#cd ')).toBe('AB-123CD');
  });
});

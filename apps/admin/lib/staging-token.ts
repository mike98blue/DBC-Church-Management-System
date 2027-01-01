import { createHash, createPrivateKey, sign } from 'node:crypto';

/**
 * Mints a short-lived API token for the staging admin identity. The API derives
 * the matching public key from the same secret (apps/api/src/staging.ts).
 */
const PKCS8_ED25519_PREFIX = Buffer.from('302e020100300506032b657004220420', 'hex');

export function stagingToken(): string | undefined {
  const secret = process.env.STAGING_AUTH_SECRET;
  if (!secret) return undefined;

  const seed = createHash('sha256').update(secret).digest();
  const key = createPrivateKey({
    key: Buffer.concat([PKCS8_ED25519_PREFIX, seed]),
    format: 'der',
    type: 'pkcs8',
  });
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const input = `${encode({ alg: 'EdDSA', typ: 'JWT', kid: 'staging' })}.${encode({
    iss: 'churchos-staging',
    aud: 'churchos-api',
    sub: 'staging-admin',
    iat: now,
    exp: now + 300,
  })}`;
  return `${input}.${sign(null, Buffer.from(input), key).toString('base64url')}`;
}

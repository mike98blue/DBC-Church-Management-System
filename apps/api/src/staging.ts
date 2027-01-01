/**
 * Staging entry point (render.yaml). Until a managed OIDC provider is chosen
 * (ADR 0003) this makes the API trust a key derived from STAGING_AUTH_SECRET,
 * so tokens still go through the normal production signature checks. It also
 * applies migrations, provisions the staging admin, and loads synthetic data.
 *
 * Never point this at a database holding real congregation data.
 */
import { createHash, createPrivateKey, createPublicKey } from 'node:crypto';
import { dirname, join } from 'node:path';
import { ALL_PERMISSIONS } from '@churchos/auth';
import {
  createDb,
  directoryPreferences,
  events,
  funds,
  groupMembers,
  groups,
  householdMembers,
  households,
  people,
  permissions,
  rolePermissions,
  roles,
  userPermissionScopes,
  userRoles,
  users,
  type Database,
} from '@churchos/db';
import { logger } from '@churchos/observability';
import { eq } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/node-postgres/migrator';

const PKCS8_ED25519_PREFIX = Buffer.from('302e020100300506032b657004220420', 'hex');

function configureAuth(secret: string): void {
  const seed = createHash('sha256').update(secret).digest();
  const privateKey = createPrivateKey({
    key: Buffer.concat([PKCS8_ED25519_PREFIX, seed]),
    format: 'der',
    type: 'pkcs8',
  });
  const jwk = createPublicKey(privateKey).export({ format: 'jwk' });
  process.env.OIDC_JWKS_JSON = JSON.stringify({
    keys: [{ ...jwk, alg: 'EdDSA', use: 'sig', kid: 'staging' }],
  });
  process.env.OIDC_ISSUER = 'churchos-staging';
  process.env.OIDC_AUDIENCE = 'churchos-api';
}

async function provisionAdmin(db: Database): Promise<void> {
  await db.transaction(async (tx) => {
    await tx
      .insert(permissions)
      .values(ALL_PERMISSIONS.map((name) => ({ name })))
      .onConflictDoNothing();
    await tx
      .insert(roles)
      .values({ name: 'staging-admin', description: 'All permissions (staging only)' })
      .onConflictDoNothing();
    await tx
      .insert(users)
      .values({ externalSubject: 'staging-admin', displayName: 'Staging Admin' })
      .onConflictDoNothing();

    const [role] = await tx.select().from(roles).where(eq(roles.name, 'staging-admin'));
    const [user] = await tx.select().from(users).where(eq(users.externalSubject, 'staging-admin'));
    if (!role || !user) throw new Error('Staging admin was not provisioned');

    const allPermissions = await tx.select().from(permissions);
    await tx
      .insert(rolePermissions)
      .values(allPermissions.map((p) => ({ roleId: role.id, permissionId: p.id })))
      .onConflictDoNothing();
    await tx.insert(userRoles).values({ userId: user.id, roleId: role.id }).onConflictDoNothing();
    await tx
      .insert(userPermissionScopes)
      .values(
        ALL_PERMISSIONS.map((permission) => ({
          userId: user.id,
          permission,
          scope: 'organization',
        })),
      )
      .onConflictDoNothing();
  });
}

async function seedSyntheticData(db: Database): Promise<void> {
  const existing = await db.select({ id: people.id }).from(people).limit(1);
  if (existing.length > 0) return;

  await db.transaction(async (tx) => {
    const inserted = await tx
      .insert(people)
      .values([
        { firstName: 'Alex', lastName: 'Example', status: 'staff' },
        { firstName: 'Jordan', lastName: 'Example', status: 'member' },
        { firstName: 'Taylor', lastName: 'Example', status: 'member' },
        { firstName: 'Morgan', lastName: 'Example', status: 'guest' },
      ])
      .returning();
    const [household] = await tx
      .insert(households)
      .values({ name: 'Example Household' })
      .returning();
    const [group] = await tx
      .insert(groups)
      .values({ name: 'Example Bible Study', type: 'bible_study', visibility: 'public' })
      .returning();
    if (!household || !group) throw new Error('Synthetic seed failed');

    await tx.insert(householdMembers).values(
      inserted.map((person, index) => ({
        householdId: household.id,
        personId: person.id,
        role: index === 0 ? ('head' as const) : ('other' as const),
      })),
    );
    await tx
      .insert(groupMembers)
      .values(inserted.map((person) => ({ groupId: group.id, personId: person.id })));
    await tx
      .insert(directoryPreferences)
      .values(inserted.slice(0, 2).map((p) => ({ personId: p.id, showInDirectory: true })));
    await tx.insert(funds).values({ name: 'General', description: 'Synthetic test fund' });
    const startsAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    startsAt.setUTCMinutes(0, 0, 0);
    await tx.insert(events).values({ title: 'Example Sunday Service', startsAt });
  });
  logger.info('Loaded synthetic staging data');
}

async function main(): Promise<void> {
  const secret = process.env.STAGING_AUTH_SECRET;
  const databaseUrl = process.env.DATABASE_URL;
  if (!secret || secret.length < 32) {
    throw new Error('STAGING_AUTH_SECRET must be at least 32 characters');
  }
  if (!databaseUrl) throw new Error('DATABASE_URL is required');

  configureAuth(secret);
  const db = createDb(databaseUrl);
  try {
    const dbPackage = dirname(require.resolve('@churchos/db/package.json'));
    await migrate(db, { migrationsFolder: join(dbPackage, 'drizzle') });
    await provisionAdmin(db);
    await seedSyntheticData(db);
  } finally {
    await db.$client.end();
  }
  await import('./main.js');
}

main().catch((error) => {
  logger.error({ err: error }, 'Staging startup failed');
  process.exit(1);
});

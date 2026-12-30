/**
 * Creates one real platform super admin, or resets an existing super admin's password.
 *
 *   npm run create:super-admin -- person@example.com "Full Name"                 (preview only)
 *   npm run create:super-admin -- person@example.com "Full Name" --apply
 *   npm run create:super-admin -- person@example.com --reset-password
 *
 * The password is typed at a hidden prompt, so it never reaches the shell history or logs.
 * Creating never changes an existing user, and resetting only works on super admins.
 */
import bcrypt from 'bcrypt';
import readline from 'readline';
import { Writable } from 'stream';
import { env } from '../config/env';
import { prisma } from '../config/database';
import { firebaseAuth } from '../config/firebase';

const MIN_PASSWORD_LENGTH = 12;

type AskPassword = () => Promise<string>;

const cleanEmail = (rawEmail: string) => {
  const email = (rawEmail || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Give a valid email address.');
  return email;
};

const showDatabase = () => {
  const db = new URL(env.DATABASE_URL);
  console.log(`Database: ${db.pathname.slice(1)} on ${db.hostname}`);
};

const checkPassword = (password: string) => {
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`The password needs at least ${MIN_PASSWORD_LENGTH} characters. Nothing was changed.`);
  }
};

const findFirebaseUser = async (email: string) => {
  try {
    return await firebaseAuth.getUserByEmail(email);
  } catch (error: any) {
    if (error.code === 'auth/user-not-found') return null;
    throw error;
  }
};

export async function createSuperAdmin(rawEmail: string, rawName: string, apply: boolean, askPassword: AskPassword) {
  const email = cleanEmail(rawEmail);
  const name = (rawName || '').trim();
  if (!name) throw new Error('Give a full name after the email address.');
  showDatabase();

  // Selects are explicit so this also works before the latest columns exist
  const existing = await prisma.user.findFirst({
    where: { email: { equals: email, mode: 'insensitive' } },
    select: { id: true },
  });
  if (existing) throw new Error('That email already has an account. Nothing was changed.');

  // A leftover sign-in with no account can be reused, because its password is replaced
  const leftover = await findFirebaseUser(email);
  if (leftover) {
    const linked = await prisma.user.findFirst({ where: { firebase_uid: leftover.uid }, select: { id: true } });
    if (linked || leftover.providerData.some((provider) => provider.providerId !== 'password')) {
      throw new Error('That email already has a Firebase sign-in that is in use. Nothing was changed.');
    }
  }

  const role = await prisma.role.findFirst({
    where: { name: 'super_admin', organization: { status: 'ACTIVE' } },
    orderBy: { created_at: 'asc' },
    select: { id: true, organization_id: true, organization: { select: { name: true } } },
  });
  if (!role) throw new Error('No super_admin role found in an active organisation. Nothing was changed.');

  console.log(`Will create super admin ${name} <${email}> under "${role.organization.name}".`);
  if (leftover) console.log('An unused Firebase sign-in for this email will be reused with the new password.');
  if (!apply) {
    console.log('Preview only, nothing was changed. Add --apply to create the account.');
    return null;
  }

  const password = await askPassword();
  checkPassword(password);
  const passwordHash = await bcrypt.hash(password, 10);

  const signIn = { displayName: name, emailVerified: true, disabled: false, password };
  const firebaseUser = leftover
    ? await firebaseAuth.updateUser(leftover.uid, signIn)
    : await firebaseAuth.createUser({ email, ...signIn });

  try {
    if (leftover) await firebaseAuth.revokeRefreshTokens(leftover.uid);
    const user = await prisma.user.create({
      data: {
        email,
        full_name: name,
        firebase_uid: firebaseUser.uid,
        password_hash: passwordHash,
        organization_id: role.organization_id,
        status: 'ACTIVE',
        email_verified: true,
        approved_at: new Date(),
        user_roles: { create: { role_id: role.id } },
      },
      select: { id: true },
    });
    console.log('Created. You can now sign in with this email and password.');
    return user.id;
  } catch (error) {
    if (!leftover) await firebaseAuth.deleteUser(firebaseUser.uid);
    throw error;
  }
}

export async function resetSuperAdminPassword(rawEmail: string, askPassword: AskPassword) {
  const email = cleanEmail(rawEmail);
  showDatabase();

  const user = await prisma.user.findFirst({
    where: { email, user_roles: { some: { role: { name: 'super_admin' } } } },
    select: { id: true, firebase_uid: true },
  });
  if (!user) throw new Error('No super admin has that email. Nothing was changed.');

  console.log(`Will reset the password for ${email} and sign out its devices.`);
  const password = await askPassword();
  checkPassword(password);
  const passwordHash = await bcrypt.hash(password, 10);

  await firebaseAuth.updateUser(user.firebase_uid, { password });
  await firebaseAuth.revokeRefreshTokens(user.firebase_uid);
  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { password_hash: passwordHash, session_version: { increment: 1 } },
      select: { id: true },
    }),
    prisma.userSession.updateMany({
      where: { user_id: user.id, revoked_at: null },
      data: { revoked_at: new Date(), revoked_reason: 'LOGOUT_ALL' },
    }),
  ]);
  console.log('Password changed.');
}

/** Asks twice without showing what is typed. */
export const promptForPassword: AskPassword = async () => {
  const silent = new Writable({ write: (_chunk, _encoding, done) => done() });
  const input = readline.createInterface({ input: process.stdin, output: silent, terminal: true });
  input.on('SIGINT', () => {
    console.log('\nCancelled. Nothing was changed.');
    process.exit(130);
  });
  const ask = (label: string) =>
    new Promise<string>((resolve) => {
      process.stdout.write(label);
      input.question('', (answer) => {
        process.stdout.write('\n');
        resolve(answer);
      });
    });

  try {
    const first = await ask(`Password (at least ${MIN_PASSWORD_LENGTH} characters, hidden while typing): `);
    checkPassword(first);
    if ((await ask('Type it again: ')) !== first) {
      throw new Error('The passwords did not match. Nothing was changed.');
    }
    return first;
  } finally {
    input.close();
  }
};

if (require.main === module) {
  const args = process.argv.slice(2);
  const [email, name] = args.filter((arg) => !arg.startsWith('--'));
  const task = args.includes('--reset-password')
    ? resetSuperAdminPassword(email, promptForPassword)
    : createSuperAdmin(email, name, args.includes('--apply'), promptForPassword);
  task
    .catch((error) => {
      console.error(`Stopped: ${error.message}`);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}

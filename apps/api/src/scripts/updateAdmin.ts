import readline from 'readline';
import { Writable } from 'stream';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { Role } from '../models/Role.js';
import { User, IUser } from '../models/User.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { hashPassword, validatePasswordStrength } from '../utils/password.js';
import { recordAudit } from '../services/auditService.js';
import { env } from '../config/env.js';

/**
 * Prompts the user via terminal with support for masking/hiding sensitive input.
 */
function promptInput(query: string, hide = false): Promise<string> {
  return new Promise((resolve) => {
    let muted = false;
    const mutableStdout = new Writable({
      write(chunk, encoding, callback) {
        if (!muted) {
          process.stdout.write(chunk, encoding);
        }
        callback();
      },
    });

    const rl = readline.createInterface({
      input: process.stdin,
      output: mutableStdout,
      terminal: true,
    });

    process.stdout.write(query);
    muted = hide;

    rl.question('', (answer) => {
      rl.close();
      if (hide) {
        process.stdout.write('\n');
      }
      resolve(answer.trim());
    });
  });
}

export interface UpdateAdminOptions {
  username?: string;
  email?: string;
  password?: string;
  fromEnv?: boolean;
  skipConfirm?: boolean;
}

export async function updateAdminCredentials(options: UpdateAdminOptions = {}): Promise<{
  success: boolean;
  username: string;
  email: string;
}> {
  const adminRole = await Role.findOne({ name: 'ADMIN' });
  if (!adminRole) {
    throw new Error("ADMIN role not found. Please run 'npm run db:seed' first.");
  }

  // Find the existing administrator account
  const existingAdmin = await User.findOne({ role_id: adminRole._id });
  if (!existingAdmin) {
    throw new Error(
      "No existing administrator account found. Please run 'npm run db:seed' to seed the initial administrator."
    );
  }

  console.log(`[Admin Update] Located administrator account: '${existingAdmin.username}' (${existingAdmin.email})`);

  let targetUsername = options.username;
  let targetEmail = options.email;
  let targetPassword = options.password;

  if (options.fromEnv) {
    targetUsername = env.ADMIN_INITIAL_USERNAME;
    targetEmail = env.ADMIN_INITIAL_EMAIL;
    targetPassword = env.ADMIN_INITIAL_PASSWORD;

    if (!targetUsername || !targetEmail || !targetPassword) {
      throw new Error(
        'ADMIN_INITIAL_USERNAME, ADMIN_INITIAL_EMAIL, and ADMIN_INITIAL_PASSWORD must all be defined in apps/api/.env when using --from-env.'
      );
    }
  } else if (!targetUsername || !targetEmail || !targetPassword) {
    // Interactive prompt
    const inputUsername = await promptInput(
      `Enter new administrator username [${existingAdmin.username}]: `
    );
    targetUsername = inputUsername || existingAdmin.username;

    const inputEmail = await promptInput(
      `Enter new administrator email [${existingAdmin.email}]: `
    );
    targetEmail = inputEmail || existingAdmin.email;

    targetPassword = await promptInput('Enter new password (input hidden): ', true);
    if (!targetPassword) {
      throw new Error('Password cannot be empty.');
    }

    const confirmPassword = await promptInput('Confirm new password (input hidden): ', true);
    if (targetPassword !== confirmPassword) {
      throw new Error('Passwords do not match.');
    }
  }

  // Validate format and complexity
  const usernameRegex = /^[a-zA-Z0-9_-]{3,30}$/;
  if (!usernameRegex.test(targetUsername)) {
    throw new Error('Username must be 3-30 alphanumeric characters, underscores, or dashes.');
  }

  const emailRegex = /^\S+@\S+\.\S+$/;
  if (!emailRegex.test(targetEmail)) {
    throw new Error('Invalid email address format.');
  }

  const validation = validatePasswordStrength(targetPassword);
  if (!validation.isValid) {
    throw new Error(`Password complexity validation failed: ${validation.message}`);
  }

  // Prevent username or email collisions with other accounts
  const conflict = await User.findOne({
    _id: { $ne: existingAdmin._id },
    $or: [{ username: targetUsername.toLowerCase().trim() }, { email: targetEmail.toLowerCase().trim() }],
  });

  if (conflict) {
    throw new Error(
      `Username '${targetUsername}' or email '${targetEmail}' is already taken by another user account.`
    );
  }

  // Confirmation before applying changes
  if (!options.skipConfirm) {
    const confirmation = await promptInput(
      `Confirm updating administrator '${existingAdmin.username}' to '${targetUsername}' (${targetEmail})? (y/N): `
    );
    if (confirmation.toLowerCase() !== 'y' && confirmation.toLowerCase() !== 'yes') {
      console.log('[Admin Update] Update canceled by user. No changes were made.');
      return { success: false, username: existingAdmin.username, email: existingAdmin.email };
    }
  }

  // Hash using Argon2id
  const passwordHash = await hashPassword(targetPassword);

  const previousUsername = existingAdmin.username;
  const previousEmail = existingAdmin.email;

  // Update existing administrator (idempotent, single account)
  existingAdmin.username = targetUsername.toLowerCase().trim();
  existingAdmin.email = targetEmail.toLowerCase().trim();
  existingAdmin.password_hash = passwordHash;
  existingAdmin.status = 'ACTIVE';
  existingAdmin.security.failed_login_attempts = 0;
  existingAdmin.security.lockout_until = undefined as any;
  existingAdmin.security.password_changed_at = new Date();

  await existingAdmin.save();

  // Revoke all active refresh token sessions for this administrator upon credential update
  await RefreshToken.updateMany(
    { user_id: existingAdmin._id, is_revoked: false },
    { $set: { is_revoked: true, revoked_at: new Date(), revoked_reason: 'ADMIN_CREDENTIALS_UPDATED' } }
  );

  // Immutable security audit log
  await recordAudit({
    actor: {
      user_id: existingAdmin._id,
      username: previousUsername,
      role: 'ADMIN',
      ip_address: '127.0.0.1',
      user_agent: 'SentinelX Admin Credential Update CLI',
    },
    action: 'ADMIN_CREDENTIALS_UPDATED',
    target_resource: { collection_name: 'users', resource_id: existingAdmin._id.toString() },
    status: 'SUCCESS',
    metadata: {
      previous_username: previousUsername,
      new_username: existingAdmin.username,
      previous_email: previousEmail,
      new_email: existingAdmin.email,
    },
  });

  console.log(
    `[Admin Update] Successfully updated administrator '${existingAdmin.username}' (${existingAdmin.email}).`
  );
  console.log('[Admin Update] Password hash updated with Argon2id. Plaintext password was not logged or stored.');
  console.log('[Admin Update] Security audit record written successfully.');

  return { success: true, username: existingAdmin.username, email: existingAdmin.email };
}

// Direct CLI execution
if (process.argv[1]?.endsWith('updateAdmin.ts') || process.argv[1]?.endsWith('updateAdmin.js')) {
  (async () => {
    try {
      const args = process.argv.slice(2);
      const fromEnv = args.includes('--from-env');
      const skipConfirm = args.includes('--yes') || args.includes('-y');

      await connectDatabase();
      await updateAdminCredentials({ fromEnv, skipConfirm });
      await disconnectDatabase();
      process.exit(0);
    } catch (err: any) {
      console.error('[Admin Update] Error:', err.message || err);
      await disconnectDatabase().catch(() => {});
      process.exit(1);
    }
  })();
}


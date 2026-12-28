import crypto from 'crypto';
import { BillingService } from './billing.service.js';
import { SuperAdminService } from '../superadmin/superadmin.service.js';
import { prisma } from '../../lib/prisma.js';

const billingService = new BillingService();
const superAdminService = new SuperAdminService();

const SCHEDULER_LOCK_NAME = 'auto_billing_scheduler';
const SCHEDULER_LEASE_SECONDS = 600; // 10 min lease (auto-expires after crashes/hard kills)

let schedulerStarted = false;
let isTickRunning = false;

/**
 * Pool-safe distributed lease lock backed by `scheduler_locks`.
 * Unlike session-level `pg_try_advisory_lock`, this works safely across pooled
 * Prisma connections and automatically recovers if a process crashes mid-tick.
 */
async function tryAcquireSchedulerLease(ownerId: string): Promise<boolean> {
  const rows = await prisma.$queryRawUnsafe<Array<{ owner_id: string }>>(
    `
    INSERT INTO scheduler_locks (name, owner_id, locked_until, updated_at)
    VALUES ($1, $2, NOW() + make_interval(secs => $3), NOW())
    ON CONFLICT (name) DO UPDATE
      SET owner_id = EXCLUDED.owner_id,
          locked_until = EXCLUDED.locked_until,
          updated_at = NOW()
      WHERE scheduler_locks.locked_until < NOW()
         OR scheduler_locks.owner_id = EXCLUDED.owner_id
    RETURNING owner_id;
    `,
    SCHEDULER_LOCK_NAME,
    ownerId,
    SCHEDULER_LEASE_SECONDS
  );
  return rows.length > 0 && rows[0].owner_id === ownerId;
}

async function releaseSchedulerLease(ownerId: string): Promise<void> {
  await prisma.$executeRawUnsafe(
    `
    UPDATE scheduler_locks
       SET locked_until = NOW(),
           updated_at = NOW()
     WHERE name = $1 AND owner_id = $2;
    `,
    SCHEDULER_LOCK_NAME,
    ownerId
  );
}

/**
 * Starts the background scheduled billing runner (auto-generate invoices,
 * mark overdue invoices, and auto-isolate customers past grace period).
 * Runs an initial check shortly after boot, then checks every 5 minutes.
 */
export function startBillingScheduler() {
  if (schedulerStarted) return;
  schedulerStarted = true;

  const instanceOwnerId = `${process.pid}-${crypto.randomBytes(6).toString('hex')}`;

  const runSafeTick = async () => {
    if (isTickRunning) return;
    isTickRunning = true;
    let lockAcquired = false;
    try {
      lockAcquired = await tryAcquireSchedulerLease(instanceOwnerId);
      if (!lockAcquired) return;

      await billingService.runAutoBillingSchedulerTick();
      await superAdminService.runPartnershipDueBillingCheck();
    } catch (err) {
      console.error('[AutoBillingScheduler] Tick error:', err);
    } finally {
      if (lockAcquired) {
        await releaseSchedulerLease(instanceOwnerId).catch(() => {});
      }
      isTickRunning = false;
    }
  };

  setTimeout(runSafeTick, 5000);
  setInterval(runSafeTick, 5 * 60 * 1000);
}

/**
 * MIRA — Shared Job Retention Policy (3 Months / 90 Days)
 * Re-exports pure runtime logic from lib/jobRetention.js with strict TypeScript types.
 */

export {
  MAX_JOB_AGE_DAYS,
  MAX_JOB_AGE_MONTHS,
  getJobsRetentionCutoff,
  isJobWithinRetentionWindow,
  normalizeJobTimestamp,
  purgeExpiredJobs
} from '../../lib/jobRetention.js';

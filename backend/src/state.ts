import type { JobState } from './types.js';
const jobs = new Map<string, JobState>();
export async function setJobState(jobId: string, state: JobState) {
  jobs.set(jobId, state);
  setTimeout(() => jobs.delete(jobId), 3600_000).unref();
}
export async function getJobState(jobId: string): Promise<JobState | null> {
  return jobs.get(jobId) ?? null;
}

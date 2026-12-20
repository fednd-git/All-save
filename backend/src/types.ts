export type JobStatus = 'queued' | 'downloading' | 'completed' | 'failed';
export interface JobState {
  id: string; url: string; status: JobStatus; progress: number;
  title?: string; filename?: string; error?: string; createdAt: number;
}

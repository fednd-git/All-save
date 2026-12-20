import { downloadVideo, cleanupFiles } from './ytdlp.js';
import { setJobState } from './state.js';

// In-memory queue: Render's free tier is one Docker service, no Redis.
// Concurrency 2, FIFO. Jobs don't survive a restart/sleep — acceptable
// for a personal downloader; the UI surfaces failures honestly.
const CONCURRENCY = Number(process.env.WORKER_CONCURRENCY ?? 2);
let running = 0;
const pending: Array<() => Promise<void>> = [];

function pump() {
  while (running < CONCURRENCY && pending.length) {
    const task = pending.shift()!;
    running++;
    task().catch(() => {}).finally(() => { running--; pump(); });
  }
}

export async function enqueueDownload(url: string, jobId: string) {
  pending.push(async () => {
    const createdAt = Date.now();
    await setJobState(jobId, { id: jobId, url, status: 'downloading', progress: 0, createdAt });
    let lastWritten = 0;
    try {
      const result = await downloadVideo({
        url, jobId,
        onProgress: (p) => {
          if (p - lastWritten >= 2 || p >= 100) {
            lastWritten = p;
            setJobState(jobId, { id: jobId, url, status: 'downloading', progress: p, createdAt }).catch(() => {});
          }
        },
      });
      await setJobState(jobId, { id: jobId, url, status: 'completed', progress: 100, title: result.title, filename: result.filename, createdAt });
      cleanupFiles(result.filePath.replace(/\.[^.]+$/, '.info.json'));
      setTimeout(() => cleanupFiles(result.filePath), 3600_000).unref();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await setJobState(jobId, { id: jobId, url, status: 'failed', progress: 0, error: message.slice(0, 500), createdAt });
    }
  });
  pump();
}

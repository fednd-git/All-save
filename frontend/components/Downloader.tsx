'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { PlatformIcon, detectPlatform } from './PlatformIcon';
import { ProgressRing } from './ProgressRing';

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';
type JobState = {
  id: string; status: 'queued' | 'downloading' | 'completed' | 'failed';
  progress: number; title?: string; filename?: string; error?: string;
};

const token = () => (typeof window !== 'undefined' ? localStorage.getItem('getit-token') || '' : '');
const authHeaders = (): Record<string, string> => (token() ? { 'X-Getit-Token': token() } : {});
function askToken() {
  const t = prompt('This Get-it is private. Enter the access token:');
  if (t) localStorage.setItem('getit-token', t.trim());
  return !!t;
}

export function Downloader() {
  const [url, setUrl] = useState('');
  const [job, setJob] = useState<JobState | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPolling = useCallback(() => {
    if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; }
  }, []);
  useEffect(() => stopPolling, [stopPolling]);

  const startPolling = useCallback((jobId: string) => {
    stopPolling();
    pollRef.current = setInterval(async () => {
      try {
        const res = await fetch(`${API}/api/job/${jobId}`, { headers: authHeaders() });
        if (!res.ok) throw new Error('Job expired');
        const data: JobState = await res.json();
        setJob(data);
        if (data.status === 'completed' || data.status === 'failed') {
          stopPolling(); setLoading(false);
          if (data.status === 'failed') setError(data.error ?? 'Download failed');
        }
      } catch (e) {
        stopPolling(); setLoading(false);
        setError(e instanceof Error ? e.message : 'Something went wrong');
      }
    }, 800);
  }, [stopPolling]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = url.trim();
    if (!trimmed) return;
    setError(null); setJob(null); setLoading(true);
    try {
      const post = () => fetch(`${API}/api/download`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ url: trimmed }),
      });
      let res = await post();
      if (res.status === 401 && askToken()) res = await post();
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? 'Could not start the download');
      }
      const { jobId } = await res.json();
      startPolling(jobId);
    } catch (e) {
      setLoading(false);
      setError(e instanceof Error ? e.message : 'Something went wrong');
    }
  }

  const isDone = job?.status === 'completed';
  const isBusy = loading && job?.status !== 'completed' && job?.status !== 'failed';
  const fileHref = job ? `${API}/api/file/${job.id}${token() ? `?token=${encodeURIComponent(token())}` : ''}` : '#';

  return (
    <main className="shell">
      <header className="topbar glass-bold glass-hover">
        <div className="brand"><span className="brand-mark glass-subtle">⬇</span><span>Get-it</span></div>
        <span className="badge glass-subtle">1000+ sites</span>
      </header>
      <section className="hero">
        <h1>Save any video.<br /><span className="grad">No drama.</span></h1>
        <p className="sub">Paste a link from YouTube, X, Instagram, Facebook, TikTok, Reddit, and thousands more.</p>
        <form className="glass-bold panel" onSubmit={handleSubmit}>
          <div className="input-row">
            <span className="platform-icon glass-subtle" aria-hidden><PlatformIcon url={url} /></span>
            <input className="url-input" type="url" inputMode="url" placeholder="https://…"
              value={url} onChange={(e) => setUrl(e.target.value)} aria-label="Video URL" required />
            <button className="cta focus-ring" type="submit" disabled={loading || !url.trim()}>
              {loading ? 'Working…' : 'Download'}
            </button>
          </div>
          {error && <p className="error" role="alert">{error}</p>}
          {job && (
            <div className="status glass-subtle" aria-live="polite">
              {isBusy && <ProgressRing progress={job.progress} />}
              <div className="status-copy">
                {job.status === 'queued' && <p>Queued — starting soon…</p>}
                {job.status === 'downloading' && (<>
                  <p className="status-title">{job.title ?? 'Downloading…'}</p>
                  <p className="status-sub">{job.progress.toFixed(0)}% complete</p>
                </>)}
                {job.status === 'failed' && <p className="status-title">Couldn&apos;t finish</p>}
                {isDone && (<>
                  <p className="status-title">{job.title ?? 'Ready'}</p>
                  <p className="status-sub">Your file is ready.</p>
                  <a className="download-link" href={fileHref}>Download file</a>
                </>)}
              </div>
            </div>
          )}
        </form>
        <div className="platforms" aria-label="Supported platforms">
          {['YouTube', 'X', 'Instagram', 'Facebook', 'TikTok', 'Reddit'].map((p) => (
            <span key={p} className="pill glass-subtle">{p}</span>
          ))}
        </div>
      </section>
    </main>
  );
}

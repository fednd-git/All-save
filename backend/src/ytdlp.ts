import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { COOKIE_FILE } from './cookies.js';

export const DOWNLOAD_DIR = path.resolve(process.cwd(), 'downloads');
fs.mkdirSync(DOWNLOAD_DIR, { recursive: true });
const MAX_MB = Number(process.env.MAX_FILESIZE_MB ?? 500);

export interface DownloadResult { filePath: string; filename: string; title: string; duration?: number; }

function baseArgs(url: string, jobId: string, useCookies: boolean): string[] {
  const args = [
    '--no-playlist', '--no-warnings', '--newline', '--write-info-json',
    '--progress-template', 'download:%(progress._percent_str)s',
    '-o', path.join(DOWNLOAD_DIR, `${jobId}.%(ext)s`),
    '--merge-output-format', 'mp4',
    '-f', 'bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best',
    '--max-filesize', `${MAX_MB}M`,
    '--retries', '5', '--fragment-retries', '5', '--socket-timeout', '30',
    '--', url,
  ];
  if (useCookies && fs.existsSync(COOKIE_FILE)) args.unshift('--cookies', COOKIE_FILE);
  if (process.env.YTDLP_PROXY) args.unshift('--proxy', process.env.YTDLP_PROXY);
  if (/youtube\.com|youtu\.be/i.test(url)) {
    args.unshift('--extractor-args', 'youtube:player_client=android,web,mweb', '--extractor-retries', '3');
  }
  return args;
}

function readInfo(filePath: string): { title?: string; duration?: number } {
  const infoPath = filePath.replace(/\.[^.]+$/, '.info.json');
  try { const j = JSON.parse(fs.readFileSync(infoPath, 'utf8')); return { title: j.title, duration: j.duration }; }
  catch { return {}; }
}

function spawnDownload(args: string[], onProgress?: (p: number) => void) {
  return new Promise<{ filePath?: string; stderr: string; code: number | null }>((resolve) => {
    const proc = spawn('yt-dlp', args);
    let stderr = ''; let lastFile: string | undefined;
    const killer = setTimeout(() => proc.kill('SIGKILL'), 10 * 60_000);
    proc.stdout.on('data', (chunk: Buffer) => {
      for (const line of chunk.toString().split('\n')) {
        const m = line.match(/download:([\d.]+)%/);
        if (m) onProgress?.(Math.min(parseFloat(m[1]), 100));
        const dest = line.match(/Destination:\s*(.+)$/); if (dest) lastFile = dest[1].trim();
        const merger = line.match(/Merging formats into "(.+?)"/); if (merger) lastFile = merger[1];
      }
    });
    proc.stderr.on('data', (c: Buffer) => { stderr = (stderr + c.toString()).slice(-4000); });
    proc.on('close', (code) => { clearTimeout(killer); resolve({ filePath: lastFile, stderr, code }); });
    proc.on('error', (err) => { clearTimeout(killer); resolve({ stderr: err.message, code: -1 }); });
  });
}

export async function downloadVideo(opts: { url: string; jobId: string; onProgress?: (p: number) => void }): Promise<DownloadResult> {
  const { url, jobId, onProgress } = opts;
  let res = await spawnDownload(baseArgs(url, jobId, true), onProgress);
  if (res.code !== 0 && /cookie|login|sign in|authentication|bot/i.test(res.stderr)) {
    res = await spawnDownload(baseArgs(url, jobId, false), onProgress);
  }
  if (res.code !== 0) {
    const tail = res.stderr.trim().split('\n').slice(-3).join(' ');
    throw new Error(tail || `yt-dlp exited with code ${res.code}`);
  }
  let filePath = res.filePath;
  if (!filePath || !fs.existsSync(filePath)) {
    const candidates = fs.readdirSync(DOWNLOAD_DIR)
      .filter((f) => f.startsWith(jobId) && !f.endsWith('.info.json') && !f.endsWith('.part'));
    if (!candidates.length) throw new Error('Download finished but no media file was found.');
    filePath = path.join(DOWNLOAD_DIR, candidates[0]);
  }
  const info = readInfo(filePath);
  return { filePath, filename: path.basename(filePath), title: info.title ?? 'video', duration: info.duration };
}

export function cleanupFiles(...paths: string[]) {
  for (const p of paths) { try { fs.unlinkSync(p); } catch { /* ignore */ } }
}

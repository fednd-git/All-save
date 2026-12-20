import 'dotenv/config';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import { nanoid } from 'nanoid';
import { z } from 'zod';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ensureCookies } from './cookies.js';
import { enqueueDownload } from './queue.js';
import { getJobState, setJobState } from './state.js';
import { DOWNLOAD_DIR } from './ytdlp.js';
import { guardUrl } from './guard.js';
import type { JobState } from './types.js';

const app = Fastify({ logger: true });
await app.register(cors, { origin: process.env.ALLOWED_ORIGIN ? process.env.ALLOWED_ORIGIN.split(',') : true });

// Optional token gate: set ACCESS_TOKEN so strangers can't burn your
// bandwidth or download with your logged-in cookies.
const ACCESS_TOKEN = process.env.ACCESS_TOKEN;
const hits = new Map<string, number[]>();
app.addHook('onRequest', async (request, reply) => {
  if (request.url.startsWith('/api/health')) return;
  if (ACCESS_TOKEN) {
    const given = (request.headers['x-getit-token'] as string) || (request.query as any)?.token || '';
    const ok = given.length === ACCESS_TOKEN.length &&
      crypto.timingSafeEqual(Buffer.from(given), Buffer.from(ACCESS_TOKEN));
    if (!ok) return reply.code(401).send({ error: 'This Get-it is private. Enter the access token.' });
  }
  const ip = request.ip; const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= 30) return reply.code(429).send({ error: 'Too many requests. Wait a minute.' });
  recent.push(now); hits.set(ip, recent);
});

const downloadSchema = z.object({ url: z.string().url().max(2048) });

app.post('/api/download', async (request, reply) => {
  const parsed = downloadSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: 'Invalid URL. Provide a full http(s) link.' });
  let url: string;
  try { url = await guardUrl(parsed.data.url); }
  catch (e) { return reply.code(400).send({ error: e instanceof Error ? e.message : 'Bad link.' }); }
  const jobId = nanoid(16);
  const initial: JobState = { id: jobId, url, status: 'queued', progress: 0, createdAt: Date.now() };
  await setJobState(jobId, initial);
  await enqueueDownload(url, jobId);
  return reply.code(202).send({ jobId });
});

app.get('/api/job/:id', async (request, reply) => {
  const { id } = request.params as { id: string };
  const state = await getJobState(id);
  if (!state) return reply.code(404).send({ error: 'Job not found or expired.' });
  return state;
});

const MIME: Record<string, string> = { '.mp4': 'video/mp4', '.webm': 'video/webm', '.mkv': 'video/x-matroska', '.mov': 'video/quicktime', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif' };

app.get('/api/file/:id', async (request, reply) => {
  const { id } = request.params as { id: string };
  const state = await getJobState(id);
  if (!state || state.status !== 'completed' || !state.filename) return reply.code(404).send({ error: 'File not ready.' });
  const filePath = path.join(DOWNLOAD_DIR, path.basename(state.filename));
  if (!fs.existsSync(filePath)) return reply.code(410).send({ error: 'File expired and was cleaned up.' });
  const ext = path.extname(filePath).toLowerCase();
  const safeTitle = (state.title ?? 'video').replace(/[^\w\-. ]+/g, '').trim().slice(0, 80) || 'video';
  reply.header('Content-Length', fs.statSync(filePath).size);
  reply.header('Content-Type', MIME[ext] ?? 'application/octet-stream');
  reply.header('Content-Disposition', `attachment; filename="${safeTitle}${ext}"`);
  return reply.send(fs.createReadStream(filePath));
});

app.get('/api/health', async () => ({ ok: true }));

ensureCookies();
const port = Number(process.env.PORT ?? 3001);
await app.listen({ port, host: '0.0.0.0' });

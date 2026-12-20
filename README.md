# Get-it (GlassGrab rebuild)

Multi-platform video/image downloader. Next.js frontend (Vercel) + Fastify backend with yt-dlp + ffmpeg (Docker on Render free tier, in-memory job queue).

## Deploy
1. Backend: Render → New Web Service → this repo. `render.yaml` configures it
   (Docker, free plan, health check `/api/health`).
2. Frontend: deploy `frontend/` to Vercel, set `NEXT_PUBLIC_API_URL` to the
   backend's public URL.
3. Env (backend): `ACCESS_TOKEN` (strongly recommended — without it anyone can
   use your cookies/session), `YTDLP_COOKIES_BASE64` (base64 Netscape cookies.txt
   from a secondary account), optional `YTDLP_PROXY`, `WORKER_CONCURRENCY`,
   `MAX_FILESIZE_MB` (default 500), `ALLOWED_ORIGIN` (your frontend origin).

Local: `docker compose up --build`, then `cd frontend && npm i && npm run dev`.

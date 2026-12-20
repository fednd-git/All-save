export function ProgressRing({ progress }: { progress: number }) {
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (progress / 100) * circumference;
  return (
    <svg width="64" height="64" viewBox="0 0 64 64" aria-label={`${progress}%`}>
      <circle cx="32" cy="32" r={radius} fill="none" stroke="rgba(128,128,128,0.25)" strokeWidth="4" />
      <circle cx="32" cy="32" r={radius} fill="none" stroke="var(--accent)" strokeWidth="4"
        strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={offset}
        transform="rotate(-90 32 32)" style={{ transition: 'stroke-dashoffset 0.3s ease' }} />
      <text x="32" y="36" textAnchor="middle" fontSize="12" fill="var(--foreground)" fontWeight="600">
        {Math.round(progress)}%
      </text>
    </svg>
  );
}

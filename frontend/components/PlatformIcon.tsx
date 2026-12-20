const ICONS: Record<string, string> = {
  youtube: '▶', x: '𝕏', instagram: '◉', facebook: 'f', tiktok: '♪', reddit: '◍', default: '⬇',
};
export function detectPlatform(url: string): keyof typeof ICONS {
  if (/youtube\.com|youtu\.be/i.test(url)) return 'youtube';
  if (/(twitter\.com|x\.com)/i.test(url)) return 'x';
  if (/instagram\.com/i.test(url)) return 'instagram';
  if (/facebook\.com|fb\.watch/i.test(url)) return 'facebook';
  if (/tiktok\.com/i.test(url)) return 'tiktok';
  if (/reddit\.com/i.test(url)) return 'reddit';
  return 'default';
}
export function PlatformIcon({ url }: { url: string }) {
  const platform = detectPlatform(url);
  return <span aria-label={platform}>{ICONS[platform]}</span>;
}

import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = {
  title: 'Get-it — Save any video',
  description: 'Download videos and images from YouTube, X, Instagram, Facebook, TikTok and 1000+ sites.',
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en"><body>{children}</body></html>);
}

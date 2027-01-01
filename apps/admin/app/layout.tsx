import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = { title: 'ChurchOS Staff Admin', robots: { index: false } };

// Every page reads live, authenticated data; never prerender at build time.
export const dynamic = 'force-dynamic';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'ChurchOS Staff Admin', robots: { index: false } };

// Every page reads live, authenticated data; never prerender at build time.
export const dynamic = 'force-dynamic';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: 'system-ui, sans-serif' }}>{children}</body>
    </html>
  );
}

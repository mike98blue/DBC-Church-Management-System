import Link from 'next/link';
import { PwaInstallPrompt } from '@/components/PwaInstall';

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div>
      <nav
        aria-label="Portal"
        style={{ display: 'flex', gap: '1rem', padding: '1rem', borderBottom: '1px solid #ddd' }}
      >
        <Link href="/portal">Dashboard</Link>
        <Link href="/portal/events">Events</Link>
        <Link href="/">Website home</Link>
        <span style={{ marginLeft: 'auto' }}>
          <PwaInstallPrompt />
        </span>
      </nav>
      <section style={{ padding: '1rem' }}>{children}</section>
    </div>
  );
}

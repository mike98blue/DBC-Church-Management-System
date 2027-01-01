import Link from 'next/link';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div>
      <nav aria-label="Admin">
        <strong>Staff Admin</strong>
        <Link href="/admin">Dashboard</Link>
        <Link href="/admin/people">People</Link>
        <Link href="/admin/households">Households</Link>
        <Link href="/admin/groups">Groups</Link>
        <Link href="/admin/events">Events</Link>
        <Link href="/admin/checkin">Check-in</Link>
        <Link href="/admin/worship">Worship</Link>
        <Link href="/admin/scheduling">Volunteers</Link>
        <Link href="/admin/facility">Rooms</Link>
        <Link href="/admin/giving">Giving</Link>
        <Link href="/admin/directory">Directory</Link>
        <Link href="/admin/background-checks">Background Checks</Link>
        <Link href="/admin/quickbooks">QuickBooks</Link>
        <Link href="/admin/sms">SMS</Link>
      </nav>
      {children}
    </div>
  );
}

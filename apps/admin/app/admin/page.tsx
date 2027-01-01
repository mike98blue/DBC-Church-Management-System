import { apiFetch } from '@/lib/api';

export default async function AdminDashboard() {
  const summary = await apiFetch<{
    totalPeople: number;
    upcomingEvents: number;
    totalGivingCents: number;
  }>('/api/v1/dashboard/summary');

  return (
    <main>
      <h1>Dashboard</h1>
      <p className="notice">
        Test system: use made-up information only. Do not enter real members, children or gifts yet.
      </p>
      <div className="stats">
        <div>
          <strong>{summary.totalPeople}</strong>People
        </div>
        <div>
          <strong>{summary.upcomingEvents}</strong>Upcoming events
        </div>
        <div>
          <strong>${(summary.totalGivingCents / 100).toFixed(2)}</strong>Total giving
        </div>
      </div>
    </main>
  );
}

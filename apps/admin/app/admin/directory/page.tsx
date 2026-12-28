import { apiFetch } from '@/lib/api';

export default async function AdminDirectoryPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const q = (await searchParams).q ?? '';
  const entries = await apiFetch<{ id: string; firstName: string; lastName: string }[]>(
    q ? `/api/v1/directory?q=${encodeURIComponent(q)}` : '/api/v1/directory',
  );

  return (
    <main>
      <h1>Directory</h1>
      <section>
        <form>
          <label>
            Search the directory
            <input name="q" defaultValue={q} />
          </label>
          <button type="submit">Search</button>
        </form>
        <p className="muted">Only people who have chosen to be listed appear here.</p>
        {entries.length > 0 ? (
          <ul>
            {entries.map((entry) => (
              <li key={entry.id}>
                {entry.firstName} {entry.lastName}
              </li>
            ))}
          </ul>
        ) : (
          <p>No entries found.</p>
        )}
      </section>
    </main>
  );
}

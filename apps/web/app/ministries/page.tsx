import { cmsFetch } from '@/lib/cms';

export const revalidate = 60;

export default async function MinistriesPage() {
  let ministries: { id: string; name: string; description?: string }[] = [];
  try {
    const data = await cmsFetch<{ docs: { id: string; name: string; description?: string }[] }>(
      '/api/ministries?limit=20',
    );
    ministries = data.docs;
  } catch {
    // CMS not running — show placeholder
  }

  return (
    <main>
      <h1>Ministries</h1>
      {ministries.length > 0 ? (
        <ul>
          {ministries.map((m) => (
            <li key={m.id}>
              <strong>{m.name}</strong> — {m.description ?? 'No description'}
            </li>
          ))}
        </ul>
      ) : (
        <p>Our ministries will be listed here soon.</p>
      )}
    </main>
  );
}

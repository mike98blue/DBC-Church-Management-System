import { cmsFetch } from '@/lib/cms';

export const revalidate = 60;

export default async function SermonsPage() {
  let sermons: { id: string; title: string; description?: string }[] = [];
  try {
    const data = await cmsFetch<{ docs: { id: string; title: string; description?: string }[] }>(
      '/api/sermons?limit=20',
    );
    sermons = data.docs;
  } catch {}

  return (
    <main>
      <h1>Sermons</h1>
      {sermons.length > 0 ? (
        <ul>
          {sermons.map((s) => (
            <li key={s.id}>
              <strong>{s.title}</strong> — {s.description ?? 'No description'}
            </li>
          ))}
        </ul>
      ) : (
        <p>Sermons will be available here soon.</p>
      )}
    </main>
  );
}

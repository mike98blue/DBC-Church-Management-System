import Link from 'next/link';
import { ActionForm } from '@/components/ActionForm';
import { apiFetch } from '@/lib/api';

export default async function AdminWorshipPage() {
  const [services, songs] = await Promise.all([
    apiFetch<{ id: string; title: string; serviceDate: string }[]>('/api/v1/worship/services'),
    apiFetch<{ id: string; title: string; author: string | null; key: string | null }[]>(
      '/api/v1/worship/songs',
    ),
  ]);

  return (
    <main>
      <h1>Worship</h1>
      <section>
        <h2>Plan a service</h2>
        <ActionForm path="/api/v1/worship/services" submit="Add service" success="Service added.">
          <label>
            Title
            <input name="title" required maxLength={200} />
          </label>
          <label>
            Date
            <input name="serviceDate" type="date" required />
          </label>
        </ActionForm>
        <ul>
          {services.map((service) => (
            <li key={service.id}>
              <Link href={`/admin/worship/${service.id}`}>{service.title}</Link>,{' '}
              {service.serviceDate}
            </li>
          ))}
        </ul>
        {services.length === 0 && <p>No services planned yet.</p>}
      </section>
      <section>
        <h2>Songs</h2>
        <ActionForm path="/api/v1/worship/songs" submit="Add song" success="Song added.">
          <label>
            Title
            <input name="title" required maxLength={200} />
          </label>
          <label>
            Author (optional)
            <input name="author" />
          </label>
          <label>
            Key (optional)
            <input name="key" size={5} />
          </label>
        </ActionForm>
        <ul>
          {songs.map((song) => (
            <li key={song.id}>
              {song.title}
              {song.author && `, ${song.author}`}
              {song.key && ` (${song.key})`}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

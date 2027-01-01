import { ActionForm } from '@/components/ActionForm';
import { apiFetch } from '@/lib/api';

export default async function WorshipServicePage({ params }: { params: Promise<{ id: string }> }) {
  const id = encodeURIComponent((await params).id);
  const [service, songs] = await Promise.all([
    apiFetch<{
      id: string;
      title: string;
      serviceDate: string;
      items: {
        id: string;
        type: string;
        songId: string | null;
        title: string | null;
        order: number;
        durationMinutes: number | null;
      }[];
    }>(`/api/v1/worship/services/${id}`),
    apiFetch<{ id: string; title: string }[]>('/api/v1/worship/songs'),
  ]);
  const songTitles = new Map(songs.map((song) => [song.id, song.title]));
  const nextOrder = Math.max(0, ...service.items.map((item) => item.order)) + 1;

  return (
    <main>
      <h1>{service.title}</h1>
      <p>{service.serviceDate}</p>
      <section>
        <h2>Order of service</h2>
        <ol>
          {service.items.map((item) => (
            <li key={item.id}>
              {item.type}:{' '}
              {item.title ?? (item.songId && songTitles.get(item.songId)) ?? 'Untitled'}
              {item.durationMinutes && ` (${item.durationMinutes} min)`}
            </li>
          ))}
        </ol>
        <ActionForm
          path={`/api/v1/worship/services/${service.id}/items`}
          submit="Add item"
          success="Item added."
        >
          <input type="hidden" name="order" value={nextOrder} />
          <label>
            Type
            <select name="type" defaultValue="song">
              <option value="song">Song</option>
              <option value="reading">Reading</option>
              <option value="prayer">Prayer</option>
              <option value="sermon">Sermon</option>
              <option value="other">Other</option>
            </select>
          </label>
          <label>
            Song (if a song)
            <select name="songId" defaultValue="">
              <option value="">None</option>
              {songs.map((song) => (
                <option key={song.id} value={song.id}>
                  {song.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            Title (if not a song)
            <input name="title" />
          </label>
          <label>
            Minutes
            <input name="durationMinutes" type="number" min={1} step={1} />
          </label>
        </ActionForm>
      </section>
    </main>
  );
}

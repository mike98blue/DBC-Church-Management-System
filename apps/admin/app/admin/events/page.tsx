import Link from 'next/link';
import { ActionForm } from '@/components/ActionForm';
import { apiFetch } from '@/lib/api';
import { CHURCH_TIMEZONE, formatDateTime } from '@/lib/time';

interface Event {
  id: string;
  title: string;
  startsAt: string;
  visibility: string;
}

function EventList({ events }: { events: Event[] }) {
  if (events.length === 0) return <p>None.</p>;
  return (
    <ul>
      {events.map((event) => (
        <li key={event.id}>
          <Link href={`/admin/events/${event.id}`}>{event.title}</Link>,{' '}
          {formatDateTime(event.startsAt)}
          {event.visibility === 'private' && ' (private)'}
        </li>
      ))}
    </ul>
  );
}

export default async function AdminEventsPage() {
  const events = await apiFetch<Event[]>('/api/v1/events?includePrivate=true');
  const now = Date.now();
  const upcoming = events.filter((event) => Date.parse(event.startsAt) >= now);
  const past = events.filter((event) => Date.parse(event.startsAt) < now).reverse();

  return (
    <main>
      <h1>Events</h1>
      <section>
        <h2>Add an event</h2>
        <ActionForm path="/api/v1/events" submit="Add event" success="Event added.">
          <label>
            Title
            <input name="title" required maxLength={200} />
          </label>
          <label>
            Starts
            <input name="startsAt" type="datetime-local" required />
          </label>
          <label>
            Ends (optional)
            <input name="endsAt" type="datetime-local" />
          </label>
          <label>
            Location (optional)
            <input name="location" maxLength={300} />
          </label>
          <label>
            Capacity (optional)
            <input name="capacity" type="number" min={1} step={1} />
          </label>
          <label>
            Who can see it
            <select name="visibility" defaultValue="public">
              <option value="public">Public website</option>
              <option value="private">Staff only</option>
            </select>
          </label>
        </ActionForm>
        <p className="muted">Times are in {CHURCH_TIMEZONE.replace('_', ' ')} time.</p>
      </section>
      <section>
        <h2>Upcoming</h2>
        <EventList events={upcoming} />
      </section>
      <section>
        <h2>Past (latest 20)</h2>
        <EventList events={past.slice(0, 20)} />
      </section>
    </main>
  );
}

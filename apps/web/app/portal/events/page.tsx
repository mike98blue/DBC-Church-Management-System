import { apiFetch } from '@/lib/api';

export const dynamic = 'force-dynamic';

const TIMEZONE = process.env.CHURCH_TIMEZONE ?? 'America/Phoenix';

interface Occurrence {
  eventId: string;
  title: string;
  location: string | null;
  startsAt: string;
}

export default async function EventsPage() {
  let events: Occurrence[] | null = null;
  try {
    events = await apiFetch<Occurrence[]>('/api/v1/events?occurrences=true');
  } catch (error) {
    console.error('Could not load events', error);
  }

  return (
    <main>
      <h1>Events</h1>
      {events === null ? (
        <p>Events could not be loaded. Please try again in a minute.</p>
      ) : events.length === 0 ? (
        <p>There are no upcoming events right now.</p>
      ) : (
        <ul>
          {events.slice(0, 20).map((event) => (
            <li key={`${event.eventId}-${event.startsAt}`}>
              <strong>{event.title}</strong>,{' '}
              {new Date(event.startsAt).toLocaleString('en-US', {
                timeZone: TIMEZONE,
                dateStyle: 'full',
                timeStyle: 'short',
              })}
              {event.location && `, ${event.location}`}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

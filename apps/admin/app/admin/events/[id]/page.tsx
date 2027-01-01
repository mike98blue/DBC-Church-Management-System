import { ActionForm } from '@/components/ActionForm';
import { PersonSelect } from '@/components/PersonSelect';
import { apiFetch } from '@/lib/api';
import { listAllPeople, nameLookup } from '@/lib/people';
import { formatDateTime } from '@/lib/time';

export default async function EventAdminPage({ params }: { params: Promise<{ id: string }> }) {
  const id = encodeURIComponent((await params).id);
  const [event, registrations, attendance, people] = await Promise.all([
    apiFetch<{ id: string; title: string; startsAt: string; location: string | null }>(
      `/api/v1/events/${id}`,
    ),
    apiFetch<{ id: string; personId: string | null; guestName: string | null }[]>(
      `/api/v1/events/${id}/registrations`,
    ),
    apiFetch<{ id: string; personId: string }[]>(`/api/v1/events/${id}/attendance`),
    listAllPeople(),
  ]);
  const nameOf = nameLookup(people);
  const attended = new Set(attendance.map((row) => row.personId));

  return (
    <main>
      <h1>{event.title}</h1>
      <p>
        {formatDateTime(event.startsAt)}
        {event.location && `, ${event.location}`}
      </p>
      <section>
        <h2>Registrations ({registrations.length})</h2>
        <ul>
          {registrations.map((row) => (
            <li key={row.id}>{row.guestName ?? nameOf(row.personId)}</li>
          ))}
        </ul>
        <ActionForm
          path={`/api/v1/events/${event.id}/registrations`}
          submit="Register"
          success="Registered."
        >
          <PersonSelect people={people} />
        </ActionForm>
      </section>
      <section>
        <h2>Attendance ({attendance.length})</h2>
        <ul>
          {attendance.map((row) => (
            <li key={row.id}>{nameOf(row.personId)}</li>
          ))}
        </ul>
        <ActionForm
          path={`/api/v1/events/${event.id}/attendance`}
          submit="Mark present"
          success="Attendance recorded."
        >
          <PersonSelect people={people.filter((person) => !attended.has(person.id))} />
        </ActionForm>
      </section>
    </main>
  );
}

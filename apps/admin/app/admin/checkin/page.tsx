import { ActionForm } from '@/components/ActionForm';
import { PersonSelect } from '@/components/PersonSelect';
import { apiFetch } from '@/lib/api';
import { listAllPeople, nameLookup } from '@/lib/people';
import { formatDateTime } from '@/lib/time';

export default async function CheckinPage({
  searchParams,
}: {
  searchParams: Promise<{ eventId?: string }>;
}) {
  const [events, rooms, people] = await Promise.all([
    apiFetch<{ id: string; title: string; startsAt: string }[]>(
      '/api/v1/events?includePrivate=true',
    ),
    apiFetch<{ id: string; name: string }[]>('/api/v1/facilities/rooms'),
    listAllPeople(),
  ]);
  // Today's events and anything upcoming, soonest first.
  const current = events.filter(
    (event) => Date.parse(event.startsAt) > Date.now() - 24 * 60 * 60 * 1000,
  );
  const requested = (await searchParams).eventId;
  const event = current.find((item) => item.id === requested) ?? current[0];

  if (!event) {
    return (
      <main>
        <h1>Check-in</h1>
        <p>There are no current or upcoming events. Add one under Events first.</p>
      </main>
    );
  }

  const roster = await apiFetch<
    { id: string; childPersonId: string; roomId: string | null; checkedInAt: string }[]
  >(`/api/v1/checkin/roster?eventId=${event.id}`);
  const nameOf = nameLookup(people);
  const roomNames = new Map(rooms.map((room) => [room.id, room.name]));
  const checkedIn = new Set(roster.map((row) => row.childPersonId));

  return (
    <main>
      <h1>Check-in</h1>
      <section>
        <form>
          <label>
            Event
            <select name="eventId" defaultValue={event.id} key={event.id}>
              {current.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}, {formatDateTime(item.startsAt)}
                </option>
              ))}
            </select>
          </label>
          <button type="submit">Switch event</button>
        </form>
      </section>
      <section>
        <h2>Check in a child for {event.title}</h2>
        <ActionForm key={event.id} path="/api/v1/checkin/check-in" submit="Check in">
          <input type="hidden" name="eventId" value={event.id} />
          <PersonSelect
            people={people.filter((person) => !checkedIn.has(person.id))}
            name="childPersonId"
            label="Child"
          />
          <label>
            Room (optional)
            <select name="roomId" defaultValue="">
              <option value="">No room</option>
              {rooms.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.name}
                </option>
              ))}
            </select>
          </label>
        </ActionForm>
      </section>
      <section>
        <h2>Checked in now ({roster.length})</h2>
        <div className="scroll">
          <table>
            <tbody>
              {roster.map((row) => (
                <tr key={row.id}>
                  <td>{nameOf(row.childPersonId)}</td>
                  <td>{row.roomId ? roomNames.get(row.roomId) : 'No room'}</td>
                  <td>{formatDateTime(row.checkedInAt)}</td>
                  <td>
                    <ActionForm path={`/api/v1/checkin/${row.id}/check-out`} submit="Check out">
                      <label>
                        Pickup code
                        <input
                          name="pickupCode"
                          required
                          inputMode="numeric"
                          autoComplete="off"
                          size={8}
                        />
                      </label>
                    </ActionForm>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}

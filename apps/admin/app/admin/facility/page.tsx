import { ActionForm } from '@/components/ActionForm';
import { apiFetch } from '@/lib/api';
import { formatDateTime } from '@/lib/time';

export default async function AdminFacilityPage() {
  const [rooms, reservations] = await Promise.all([
    apiFetch<{ id: string; name: string; capacity: number | null }[]>('/api/v1/facilities/rooms'),
    apiFetch<{ id: string; roomId: string; title: string; startsAt: string; endsAt: string }[]>(
      '/api/v1/facilities/reservations',
    ),
  ]);
  const roomNames = new Map(rooms.map((room) => [room.id, room.name]));

  return (
    <main>
      <h1>Rooms</h1>
      <section>
        <h2>Rooms</h2>
        <ul>
          {rooms.map((room) => (
            <li key={room.id}>
              {room.name}
              {room.capacity && ` (holds ${room.capacity})`}
            </li>
          ))}
        </ul>
        <ActionForm path="/api/v1/facilities/rooms" submit="Add room" success="Room added.">
          <label>
            Room name
            <input name="name" required maxLength={150} />
          </label>
          <label>
            Capacity (optional)
            <input name="capacity" type="number" min={1} step={1} />
          </label>
        </ActionForm>
      </section>
      <section>
        <h2>Reservations</h2>
        {reservations.length > 0 && (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>What</th>
                  <th>Room</th>
                  <th>Starts</th>
                  <th>Ends</th>
                </tr>
              </thead>
              <tbody>
                {reservations.map((row) => (
                  <tr key={row.id}>
                    <td>{row.title}</td>
                    <td>{roomNames.get(row.roomId)}</td>
                    <td>{formatDateTime(row.startsAt)}</td>
                    <td>{formatDateTime(row.endsAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {rooms.length > 0 ? (
          <ActionForm
            path="/api/v1/facilities/reservations"
            submit="Reserve"
            success="Room reserved."
          >
            <label>
              Room
              <select name="roomId">
                {rooms.map((room) => (
                  <option key={room.id} value={room.id}>
                    {room.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              What for
              <input name="title" required maxLength={200} />
            </label>
            <label>
              Starts
              <input name="startsAt" type="datetime-local" required />
            </label>
            <label>
              Ends
              <input name="endsAt" type="datetime-local" required />
            </label>
          </ActionForm>
        ) : (
          <p>Add a room first.</p>
        )}
      </section>
    </main>
  );
}

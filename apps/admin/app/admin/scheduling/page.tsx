import { ActionForm } from '@/components/ActionForm';
import { PersonSelect } from '@/components/PersonSelect';
import { apiFetch } from '@/lib/api';
import { listAllPeople, nameLookup } from '@/lib/people';

export default async function AdminSchedulingPage() {
  const [assignments, people] = await Promise.all([
    apiFetch<{ id: string; personId: string; role: string | null; scheduledFor: string }[]>(
      '/api/v1/scheduling/assignments',
    ),
    listAllPeople(),
  ]);
  const nameOf = nameLookup(people);

  return (
    <main>
      <h1>Volunteers</h1>
      <section>
        <h2>Schedule a volunteer</h2>
        <ActionForm
          path="/api/v1/scheduling/assignments"
          submit="Schedule"
          success="Volunteer scheduled."
        >
          <PersonSelect people={people} />
          <label>
            Date
            <input name="scheduledFor" type="date" required />
          </label>
          <label>
            Role (optional)
            <input name="role" />
          </label>
        </ActionForm>
      </section>
      <section>
        <h2>Schedule</h2>
        {assignments.length > 0 ? (
          <table>
            <tbody>
              {assignments.map((row) => (
                <tr key={row.id}>
                  <td>{row.scheduledFor}</td>
                  <td>{nameOf(row.personId)}</td>
                  <td>{row.role ?? 'Volunteer'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>Nobody is scheduled yet.</p>
        )}
      </section>
    </main>
  );
}

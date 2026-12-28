import { ActionForm } from '@/components/ActionForm';
import { PersonSelect } from '@/components/PersonSelect';
import { apiFetch } from '@/lib/api';
import { listAllPeople, nameLookup } from '@/lib/people';

interface Household {
  id: string;
  name: string;
}

export default async function AdminHouseholdsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const q = (await searchParams).q ?? '';
  const [all, people] = await Promise.all([
    apiFetch<Household[]>('/api/v1/households'),
    listAllPeople(),
  ]);
  const nameOf = nameLookup(people);
  const matching = all.filter((h) => h.name.toLowerCase().includes(q.toLowerCase()));
  const shown = await Promise.all(
    matching.slice(0, 20).map(async (household) => {
      const detail = await apiFetch<{ members: { personId: string; role: string }[] }>(
        `/api/v1/households/${household.id}`,
      );
      return { ...household, members: detail.members };
    }),
  );

  return (
    <main>
      <h1>Households</h1>
      <section>
        <h2>Add a household</h2>
        <ActionForm path="/api/v1/households" submit="Add household" success="Household added.">
          <label>
            Household name
            <input name="name" required maxLength={150} />
          </label>
        </ActionForm>
      </section>
      <section>
        <form>
          <label>
            Search households
            <input name="q" defaultValue={q} />
          </label>
          <button type="submit">Search</button>
        </form>
        <p className="muted">
          Showing {shown.length} of {matching.length}
          {matching.length > shown.length && '. Search to narrow the list.'}
        </p>
      </section>
      {shown.map((household) => (
        <section key={household.id}>
          <h2>{household.name}</h2>
          {household.members.length > 0 ? (
            <table>
              <tbody>
                {household.members.map((member) => (
                  <tr key={member.personId}>
                    <td>{nameOf(member.personId)}</td>
                    <td>{member.role}</td>
                    <td>
                      <ActionForm
                        path={`/api/v1/households/${household.id}/members/${member.personId}`}
                        method="DELETE"
                        submit="Remove"
                        confirm={`Remove ${nameOf(member.personId)} from ${household.name}?`}
                        quiet
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p>No members yet.</p>
          )}
          <ActionForm
            path={`/api/v1/households/${household.id}/members`}
            submit="Add member"
            success="Member added."
          >
            <PersonSelect people={people} />
            <label>
              Role
              <select name="role" defaultValue="adult">
                <option value="head">Head</option>
                <option value="spouse">Spouse</option>
                <option value="adult">Adult</option>
                <option value="child">Child</option>
                <option value="other">Other</option>
              </select>
            </label>
          </ActionForm>
        </section>
      ))}
    </main>
  );
}

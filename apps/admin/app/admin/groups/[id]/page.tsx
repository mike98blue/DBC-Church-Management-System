import { ActionForm } from '@/components/ActionForm';
import { PersonSelect } from '@/components/PersonSelect';
import { apiFetch } from '@/lib/api';
import { listAllPeople, nameLookup } from '@/lib/people';

export default async function GroupDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const id = encodeURIComponent((await params).id);
  const [{ group, members }, people] = await Promise.all([
    apiFetch<{
      group: { id: string; name: string };
      members: { personId: string; role: string }[];
    }>(`/api/v1/groups/${id}`),
    listAllPeople(),
  ]);
  const nameOf = nameLookup(people);

  return (
    <main>
      <h1>{group.name}</h1>
      <section>
        <h2>Members ({members.length})</h2>
        <table>
          <tbody>
            {members.map((member) => (
              <tr key={member.personId}>
                <td>{nameOf(member.personId)}</td>
                <td>{member.role}</td>
                <td>
                  <ActionForm
                    path={`/api/v1/groups/${group.id}/members/${member.personId}`}
                    method="DELETE"
                    submit="Remove"
                    confirm={`Remove ${nameOf(member.personId)} from ${group.name}?`}
                    quiet
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <ActionForm
          path={`/api/v1/groups/${group.id}/members`}
          submit="Add member"
          success="Member added."
        >
          <PersonSelect people={people} />
          <label>
            Role
            <select name="role" defaultValue="member">
              <option value="member">Member</option>
              <option value="leader">Leader</option>
            </select>
          </label>
        </ActionForm>
      </section>
    </main>
  );
}

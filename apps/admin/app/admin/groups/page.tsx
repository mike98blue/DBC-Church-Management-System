import Link from 'next/link';
import { ActionForm } from '@/components/ActionForm';
import { apiFetch } from '@/lib/api';

const TYPES = {
  small_group: 'Small group',
  bible_study: 'Bible study',
  ministry_team: 'Ministry team',
  class: 'Class',
  volunteer_team: 'Volunteer team',
  care_team: 'Care team',
  other: 'Other',
};

export default async function AdminGroupsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const q = (await searchParams).q ?? '';
  const all =
    await apiFetch<{ id: string; name: string; type: keyof typeof TYPES }[]>('/api/v1/groups');
  const groups = all.filter((group) =>
    `${group.name} ${TYPES[group.type]}`.toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <main>
      <h1>Groups</h1>
      <section>
        <h2>Add a group</h2>
        <ActionForm path="/api/v1/groups" submit="Add group" success="Group added.">
          <label>
            Group name
            <input name="name" required maxLength={150} />
          </label>
          <label>
            Type
            <select name="type" defaultValue="small_group">
              {Object.entries(TYPES).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </ActionForm>
      </section>
      <section>
        <form>
          <label>
            Search groups
            <input name="q" defaultValue={q} />
          </label>
          <button type="submit">Search</button>
        </form>
        {groups.length > 0 ? (
          <ul>
            {groups.map((group) => (
              <li key={group.id}>
                <Link href={`/admin/groups/${group.id}`}>{group.name}</Link>,{' '}
                {TYPES[group.type].toLowerCase()}
              </li>
            ))}
          </ul>
        ) : (
          <p>No groups found.</p>
        )}
      </section>
    </main>
  );
}

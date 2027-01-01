import { ActionForm } from '@/components/ActionForm';
import { apiFetch } from '@/lib/api';
import { fullName, type Person } from '@/lib/people';

export default async function PersonPage({ params }: { params: Promise<{ id: string }> }) {
  const id = encodeURIComponent((await params).id);
  const [person, tags] = await Promise.all([
    apiFetch<Person>(`/api/v1/people/${id}`),
    apiFetch<string[]>(`/api/v1/tags/person/${id}`),
  ]);

  return (
    <main>
      <h1>{fullName(person)}</h1>
      <section>
        <h2>Details</h2>
        <ActionForm path={`/api/v1/people/${person.id}`} method="PATCH" submit="Save changes">
          <label>
            First name
            <input name="firstName" defaultValue={person.firstName} required maxLength={100} />
          </label>
          <label>
            Last name
            <input name="lastName" defaultValue={person.lastName} required maxLength={100} />
          </label>
          <label>
            Status
            <select name="status" defaultValue={person.status}>
              <option value="guest">Guest</option>
              <option value="attendee">Attendee</option>
              <option value="member">Member</option>
              <option value="staff">Staff</option>
              <option value="inactive">Inactive</option>
            </select>
          </label>
        </ActionForm>
      </section>
      <section>
        <h2>Tags</h2>
        <p>{tags.length > 0 ? tags.join(', ') : 'No tags yet.'}</p>
        <ActionForm path="/api/v1/tags/assign" submit="Add tag" success="Tag added.">
          <input type="hidden" name="personId" value={person.id} />
          <label>
            Tag
            <input name="tagName" required maxLength={100} />
          </label>
        </ActionForm>
      </section>
    </main>
  );
}

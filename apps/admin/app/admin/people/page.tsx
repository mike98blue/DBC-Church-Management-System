import Link from 'next/link';
import { ActionForm } from '@/components/ActionForm';
import { apiFetch } from '@/lib/api';
import { fullName, type Person } from '@/lib/people';

const LIMIT = 20;

export default async function AdminPeoplePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const query = await searchParams;
  const q = query.q ?? '';
  const page = Math.max(Number(query.page) || 1, 1);
  const { data: people, total } = await apiFetch<{ data: Person[]; total: number }>(
    `/api/v1/people?q=${encodeURIComponent(q)}&limit=${LIMIT}&offset=${(page - 1) * LIMIT}`,
  );
  const pages = Math.max(Math.ceil(total / LIMIT), 1);
  const pageLink = (n: number) => `/admin/people?q=${encodeURIComponent(q)}&page=${n}` as const;

  return (
    <main>
      <h1>People</h1>
      <section>
        <h2>Add a person</h2>
        <ActionForm path="/api/v1/people" submit="Add person" success="Person added.">
          <label>
            First name
            <input name="firstName" required maxLength={100} />
          </label>
          <label>
            Last name
            <input name="lastName" required maxLength={100} />
          </label>
          <label>
            Status
            <select name="status" defaultValue="guest">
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
        <form>
          <label>
            Search by first or last name
            <input name="q" defaultValue={q} />
          </label>
          <button type="submit">Search</button>
          <a href="/admin/people/export" download>
            Export CSV
          </a>
        </form>
        <p className="muted">
          {total} total, page {page} of {pages}
        </p>
        {people.length > 0 ? (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {people.map((person) => (
                  <tr key={person.id}>
                    <td>
                      <Link href={`/admin/people/${person.id}`}>{fullName(person)}</Link>
                    </td>
                    <td>{person.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>No people found.</p>
        )}
        <p>
          {page > 1 && <Link href={pageLink(page - 1)}>Previous</Link>}{' '}
          {page < pages && <Link href={pageLink(page + 1)}>Next</Link>}
        </p>
      </section>
    </main>
  );
}

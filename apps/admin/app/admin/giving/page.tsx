import { ActionForm } from '@/components/ActionForm';
import { PersonSelect } from '@/components/PersonSelect';
import { apiFetch } from '@/lib/api';
import { listAllPeople } from '@/lib/people';
import { formatDateTime } from '@/lib/time';

export default async function AdminGivingPage() {
  const [funds, contributions, people] = await Promise.all([
    apiFetch<{ id: string; name: string }[]>('/api/v1/giving/funds'),
    apiFetch<{ id: string; amountCents: number; status: string; createdAt: string }[]>(
      '/api/v1/giving/contributions',
    ),
    listAllPeople(),
  ]);
  const recent = [...contributions]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 20);

  return (
    <main>
      <h1>Giving</h1>
      <section>
        <h2>Record a cash or check gift</h2>
        {funds.length > 0 ? (
          <ActionForm
            path="/api/v1/giving/contributions/manual"
            submit="Record gift"
            success="Gift recorded."
          >
            <PersonSelect people={people} name="donorPersonId" label="Donor" />
            <label>
              Fund
              <select name="fundId">
                {funds.map((fund) => (
                  <option key={fund.id} value={fund.id}>
                    {fund.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Amount ($)
              <input name="amountDollars" type="number" min="0.01" step="0.01" required />
            </label>
            <label>
              Method
              <select name="method">
                <option value="cash">Cash</option>
                <option value="check">Check</option>
              </select>
            </label>
            <label>
              Check number (if a check)
              <input name="checkNumber" maxLength={50} />
            </label>
          </ActionForm>
        ) : (
          <p>Add a fund first.</p>
        )}
      </section>
      <section>
        <h2>Recent gifts</h2>
        {recent.length > 0 ? (
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Amount</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((gift) => (
                <tr key={gift.id}>
                  <td>{formatDateTime(gift.createdAt)}</td>
                  <td>${(gift.amountCents / 100).toFixed(2)}</td>
                  <td>{gift.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>No gifts recorded yet.</p>
        )}
      </section>
      <section>
        <h2>Funds</h2>
        <ul>
          {funds.map((fund) => (
            <li key={fund.id}>{fund.name}</li>
          ))}
        </ul>
        <ActionForm path="/api/v1/giving/funds" submit="Add fund" success="Fund added.">
          <label>
            Fund name
            <input name="name" required maxLength={150} />
          </label>
        </ActionForm>
      </section>
    </main>
  );
}

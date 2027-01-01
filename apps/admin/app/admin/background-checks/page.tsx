import { ActionForm } from '@/components/ActionForm';
import { PersonSelect } from '@/components/PersonSelect';
import { apiFetch } from '@/lib/api';
import { listAllPeople, nameLookup } from '@/lib/people';

export default async function AdminBackgroundChecksPage() {
  const [checks, people] = await Promise.all([
    apiFetch<{ id: string; personId: string; status: string }[]>('/api/v1/background-checks'),
    listAllPeople(),
  ]);
  const nameOf = nameLookup(people);

  return (
    <main>
      <h1>Background Checks</h1>
      <p className="notice">
        Simulated: no screening company is connected. Results here are not real and must not be
        relied on.
      </p>
      <section>
        <ActionForm
          path="/api/v1/background-checks"
          submit="Simulate a request"
          success="Simulated request saved."
        >
          <PersonSelect people={people} />
        </ActionForm>
        <ul>
          {checks.map((check) => (
            <li key={check.id}>
              {nameOf(check.personId)}: {check.status} (simulated)
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

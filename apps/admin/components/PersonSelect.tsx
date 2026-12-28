import { fullName, type Person } from '@/lib/people';

export function PersonSelect({
  people,
  name = 'personId',
  label = 'Person',
}: {
  people: Person[];
  name?: string;
  label?: string;
}) {
  return (
    <label>
      {label}
      <select name={name} required defaultValue="">
        <option value="" disabled>
          Choose…
        </option>
        {people.map((person) => (
          <option key={person.id} value={person.id}>
            {fullName(person)}
          </option>
        ))}
      </select>
    </label>
  );
}

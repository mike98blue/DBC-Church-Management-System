import { apiFetch } from './api';

export interface Person {
  id: string;
  firstName: string;
  lastName: string;
  status: string;
}

/** Everyone, for name pickers and for showing names instead of IDs. */
export async function listAllPeople(): Promise<Person[]> {
  const all: Person[] = [];
  for (;;) {
    const page = await apiFetch<{ data: Person[]; total: number }>(
      `/api/v1/people?limit=100&offset=${all.length}`,
    );
    all.push(...page.data);
    if (page.data.length === 0 || all.length >= page.total) return all;
  }
}

export const fullName = (person: Person) => `${person.firstName} ${person.lastName}`;

export function nameLookup(people: Person[]): (id: string | null | undefined) => string {
  const names = new Map(people.map((person) => [person.id, fullName(person)]));
  return (id) => (id ? (names.get(id) ?? 'Unknown person') : 'Guest');
}

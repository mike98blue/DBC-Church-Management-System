import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Home',
  description: 'Welcome to DBC Church.',
};

const LINKS = [
  ['/visit', 'Visit / New Here'],
  ['/portal/events', 'Events'],
  ['/ministries', 'Ministries'],
  ['/sermons', 'Sermons'],
  ['/serve', 'Serve'],
  ['/give', 'Give'],
  ['/about', 'About'],
  ['/contact', 'Contact'],
];

export default function HomePage() {
  return (
    <main>
      <h1>DBC Church</h1>
      <p>Welcome. This is a test version of our new website, and more is being added.</p>
      <nav aria-label="Primary">
        <ul>
          {LINKS.map(([href, label]) => (
            <li key={href}>
              <a href={href}>{label}</a>
            </li>
          ))}
        </ul>
      </nav>
    </main>
  );
}

'use client';

export default function AdminError({ reset }: { reset: () => void }) {
  return (
    <main>
      <h1>This page could not load</h1>
      <p>The server may still be waking up. Wait a minute, then try again.</p>
      <button onClick={() => reset()}>Try again</button>
    </main>
  );
}

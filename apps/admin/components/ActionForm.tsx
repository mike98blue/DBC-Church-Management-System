'use client';

import { useState, useTransition } from 'react';
import { submitToApi, type ActionState } from '@/app/admin/actions';

export function ActionForm({
  path,
  method = 'POST',
  submit,
  success = 'Saved.',
  quiet = false,
  confirm,
  children,
}: {
  path: string;
  method?: 'POST' | 'PATCH' | 'DELETE';
  submit: string;
  success?: string;
  quiet?: boolean;
  confirm?: string;
  children?: React.ReactNode;
}) {
  const [state, setState] = useState<ActionState>({});
  const [pending, startTransition] = useTransition();

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (confirm && !window.confirm(confirm)) return;
        const form = event.currentTarget;
        const data = new FormData(form);
        setState({});
        startTransition(async () => {
          try {
            const result = await submitToApi(path, method, data);
            // Keep what was typed when something needs correcting.
            if (result.ok && method === 'POST') form.reset();
            setState(result);
          } catch {
            setState({ error: 'Could not reach the server. Please try again.' });
          }
        });
      }}
    >
      {children}
      <button type="submit" disabled={pending} className={quiet ? 'quiet' : undefined}>
        {pending ? 'Working…' : submit}
      </button>
      {state.ok && !state.pickupCode && (
        <p className="ok" role="status">
          {success}
        </p>
      )}
      {state.pickupCode && (
        <p className="ok" role="status">
          Checked in. Give this pickup code to the parent; it cannot be shown again:{' '}
          <span className="code">{state.pickupCode}</span>
        </p>
      )}
      {state.error && (
        <p className="error" role="alert">
          {state.error}
        </p>
      )}
    </form>
  );
}

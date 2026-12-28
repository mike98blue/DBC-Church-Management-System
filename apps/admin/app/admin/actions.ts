'use server';

import { revalidatePath } from 'next/cache';
import { apiRequest } from '@/lib/api';
import { localToIso } from '@/lib/time';

export interface ActionState {
  ok?: boolean;
  error?: string;
  /** Shown once at check-in; the API stores only its hash. */
  pickupCode?: string;
}

const INTEGER_FIELDS = new Set(['capacity', 'order', 'durationMinutes', 'tempo']);
const LOCAL_TIME_FIELDS = new Set(['startsAt', 'endsAt']);

/** Sends an admin form to the API as JSON and reports the outcome to the form. */
export async function submitToApi(
  path: string,
  method: 'POST' | 'PATCH' | 'DELETE',
  formData: FormData,
): Promise<ActionState> {
  if (!/^\/api\/v1\/[\w/-]+$/.test(path)) return { error: 'Invalid request path' };

  const body: Record<string, string | number> = {};
  try {
    for (const [key, value] of formData) {
      if (typeof value !== 'string' || value.trim() === '' || key.startsWith('$')) continue;
      if (key === 'amountDollars') body.amountCents = Math.round(Number(value) * 100);
      else if (INTEGER_FIELDS.has(key)) body[key] = Number(value);
      else if (LOCAL_TIME_FIELDS.has(key)) body[key] = localToIso(value);
      else body[key] = value.trim();
    }
  } catch {
    return { error: 'Please check the date and time' };
  }

  let res: Response;
  try {
    res = await apiRequest(path, {
      method,
      ...(method === 'DELETE' ? {} : { body: JSON.stringify(body) }),
    });
  } catch {
    return { error: 'The server is not responding. It may be waking up; try again in a minute.' };
  }

  const text = await res.text();
  let data: { message?: string | string[]; pickupCode?: string } = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    // Non-JSON body: fall back to the generic messages below.
  }
  if (!res.ok) {
    const message = Array.isArray(data.message) ? data.message.join('. ') : data.message;
    return { error: message ?? `Request failed (${res.status})` };
  }
  revalidatePath('/admin', 'layout');
  return { ok: true, pickupCode: data.pickupCode };
}

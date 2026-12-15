import { apiRequest } from '@/lib/api';

const INTEGER_FIELDS = new Set(['amountCents', 'capacity']);

/** Forwards the admin pages' HTML forms to the API as authenticated JSON. */
export async function POST(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  // The browser attaches the staging password automatically, so refuse cross-site posts.
  if (request.headers.get('sec-fetch-site') !== 'same-origin') {
    return new Response('Cross-site request refused', { status: 403 });
  }

  const body: Record<string, string | number> = {};
  for (const [key, value] of await request.formData()) {
    if (typeof value !== 'string' || value === '') continue;
    body[key] = INTEGER_FIELDS.has(key) ? Number(value) : value;
  }

  const { path } = await params;
  const res = await apiRequest(`/api/v1/${path.map(encodeURIComponent).join('/')}`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    return new Response(await res.text(), {
      status: res.status,
      headers: { 'Content-Type': res.headers.get('content-type') ?? 'text/plain' },
    });
  }

  const referer = request.headers.get('referer');
  const back = referer ? new URL(referer).pathname : '/admin';
  return new Response(null, { status: 303, headers: { Location: back } });
}

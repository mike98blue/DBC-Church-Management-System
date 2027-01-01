import { apiRequest } from '@/lib/api';

export async function GET() {
  const res = await apiRequest('/api/v1/people/export');
  const headers: Record<string, string> = {
    'Content-Type': res.headers.get('content-type') ?? 'text/plain',
  };
  if (res.ok) headers['Content-Disposition'] = 'attachment; filename="people.csv"';
  return new Response(await res.text(), { status: res.status, headers });
}

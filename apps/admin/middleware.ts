import { NextResponse, type NextRequest } from 'next/server';

/**
 * Staging gate. The admin app has no OIDC login yet, but its server holds
 * credentials for the API, so it must never be reachable without a password.
 * Fails closed in production builds. Remove once real sign-in (ADR 0003) lands.
 */
export function middleware(request: NextRequest) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) {
    if (process.env.NODE_ENV !== 'production') return NextResponse.next();
    return new NextResponse('ADMIN_PASSWORD is not configured', { status: 503 });
  }

  const [scheme, encoded] = (request.headers.get('authorization') ?? '').split(' ');
  if (scheme === 'Basic' && encoded) {
    try {
      const decoded = atob(encoded);
      if (decoded.slice(decoded.indexOf(':') + 1) === expected) return NextResponse.next();
    } catch {
      // Malformed header: fall through to the challenge.
    }
  }
  return new NextResponse('Authentication required', {
    status: 401,
    headers: { 'WWW-Authenticate': 'Basic realm="ChurchOS staging"' },
  });
}

export const config = { matcher: ['/((?!healthz$|_next/static).*)'] };

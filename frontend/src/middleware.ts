import { NextRequest, NextResponse } from 'next/server';

const PROTECTED_PREFIXES = ['/dashboard', '/transfer', '/history', '/settings'];

// ponytail: presence-only check (no signature verification — the JWT secret isn't
// available at the edge). Every API call still verifies the session server-side;
// this just avoids flashing protected pages at logged-out visitors.
export function middleware(request: NextRequest) {
  const isProtected = PROTECTED_PREFIXES.some((p) => request.nextUrl.pathname.startsWith(p));
  if (!isProtected) return NextResponse.next();

  const hasSession = request.cookies.has('pt_session');
  if (!hasSession) {
    return NextResponse.redirect(new URL('/connect', request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/dashboard/:path*', '/transfer/:path*', '/history/:path*', '/settings/:path*'],
};

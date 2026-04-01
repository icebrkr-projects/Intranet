import { NextRequest, NextResponse } from 'next/server';

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Skip proxy for static files, API routes, and Next.js internals
  if (
    pathname.startsWith('/_next/') ||
    pathname.startsWith('/api/') ||
    pathname.includes('.')
  ) {
    return NextResponse.next();
  }

  const isLoggedIn = request.cookies.get("loggedIn");
  const role = request.cookies.get("role")?.value;

  // If NOT logged in and not on login page → redirect to login
  if (!isLoggedIn && pathname !== "/login") {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // If logged in and on login page → redirect to appropriate dashboard
  if (isLoggedIn && pathname === "/login") {
    const redirectPath = role === "admin" ? "/admin" : "/student/timetable";
    return NextResponse.redirect(new URL(redirectPath, request.url));
  }

  // Block students from /admin routes
  if (isLoggedIn && pathname.startsWith("/admin") && role !== "admin") {
    return NextResponse.redirect(new URL("/student/timetable", request.url));
  }

  // Block admins from /student routes
  if (isLoggedIn && pathname.startsWith("/student") && role !== "admin" && role !== "student") {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // Block admins from /student routes specifically
  if (isLoggedIn && pathname.startsWith("/student") && role === "admin") {
    return NextResponse.redirect(new URL("/admin", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
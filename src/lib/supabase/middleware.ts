import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { hasAccess, isPublicPath, ROLE_DEFAULT_REDIRECT, type Role } from '@/config/rbac';
import { AUTH_CONFIG, isMfaRequiredForRole, isMfaRequiredForUser } from '@/config/auth';
import { proxyIwanRequest } from '@/lib/iwanProxy';
import { signAuthHeader } from '@/lib/authHeader';

// Cache maintenance status for 30 s — avoids one external fetch per request
let maintenanceCache: { active: boolean; ts: number } | null = null;
const MAINTENANCE_TTL_MS = 30_000;

async function getMaintenanceStatus(backendUrl?: string): Promise<boolean> {
  if (!backendUrl) return false;

  const now = Date.now();
  if (maintenanceCache && now - maintenanceCache.ts < MAINTENANCE_TTL_MS) {
    return maintenanceCache.active;
  }

  try {
    const res = await fetch(`${backendUrl}/api/system/maintenance`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(1500),
    });

    if (res.ok) {
      const data = await res.json();
      const active = !!data.active;
      maintenanceCache = { active, ts: now };
      return active;
    }
  } catch (e) {
    console.error('[Middleware] Maintenance check failed:', e);
  }

  // On error, preserve the last known value if available; default to false
  if (maintenanceCache) return maintenanceCache.active;
  return false;
}

const SPOOFABLE_REQUEST_HEADERS = [
  'x-auth-user',
  'x-service-role-key',
  'x-api-key',
  'x-intern-user-role',
  'x-intern-user-id',
  'x-intern-user-email',
  'x-http-method-override',
  'x-method-override',
  'x-original-method',
  'x-middleware-subrequest',
] as const;

const AUTH_RESPONSE_CACHE_HEADERS = ['cache-control', 'expires', 'pragma'] as const;

function applySupabaseCookies<T extends NextResponse>(target: T, source: NextResponse): T {
  source.cookies.getAll().forEach((cookie) => {
    target.cookies.set(cookie);
  });
  for (const headerName of AUTH_RESPONSE_CACHE_HEADERS) {
    const value = source.headers.get(headerName);
    if (value && !target.headers.has(headerName)) {
      target.headers.set(headerName, value);
    }
  }
  return target;
}

function redirectWithCookies(
  request: NextRequest,
  source: NextResponse,
  pathname: string,
  mutateUrl?: (url: URL) => void,
): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  if (mutateUrl) mutateUrl(url);
  return applySupabaseCookies(NextResponse.redirect(url), source);
}

export async function updateSession(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isPrivacyPath = pathname === '/privacy' || pathname.startsWith('/privacy/');
  const isIwanApi = pathname.startsWith('/api/iwan/');
  const isPraktikanGet =
    (pathname === '/api/praktikan' || pathname.startsWith('/api/praktikan/')) &&
    request.method === 'GET';

  const requestHeaders = new Headers(request.headers);
  for (const header of SPOOFABLE_REQUEST_HEADERS) {
    requestHeaders.delete(header);
  }
  if (!isPraktikanGet) {
    requestHeaders.delete('x-praktikan-api-key');
    requestHeaders.delete('x-external-api-key');
  }

  let supabaseResponse = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  if (
    request.method === 'OPTIONS' ||
    (pathname === '/api/monitoring/heartbeat' && request.method === 'POST') ||
    (pathname === '/api/monitoring/status' && request.method === 'GET') ||
    isPraktikanGet
  ) {
    return supabaseResponse;
  }

  // Fast-path: tanpa cookie sesi Supabase, lewati createServerClient + getUser + /api/auth/me
  const hasSupabaseCookie = request.cookies
    .getAll()
    .some((cookie) => cookie.name.startsWith('sb-'));

  if (!hasSupabaseCookie) {
    if (isIwanApi) {
      return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
    }
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const isMaintenanceMode = await getMaintenanceStatus(process.env.HONO_BACKEND_URL);
    if (!isMaintenanceMode && pathname === '/maintenance') {
      const url = request.nextUrl.clone();
      url.pathname = '/';
      return NextResponse.redirect(url);
    }
    if (
      isMaintenanceMode &&
      !pathname.startsWith('/api/auth') &&
      pathname !== '/maintenance' &&
      pathname !== '/login' &&
      !isPrivacyPath
    ) {
      const url = request.nextUrl.clone();
      url.pathname = '/maintenance';
      return NextResponse.redirect(url);
    }
    if (isPublicPath(pathname)) {
      return supabaseResponse;
    }

    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = AUTH_CONFIG.paths.login;
    return NextResponse.redirect(loginUrl);
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          // Sync updated Cookie header so Server Components/API routes do not receive stale pre-refresh tokens.
          const updatedCookieHeader = request.headers.get('cookie');
          if (updatedCookieHeader !== null) {
            requestHeaders.set('cookie', updatedCookieHeader);
          } else {
            requestHeaders.delete('cookie');
          }
          const previousCookies = supabaseResponse.cookies.getAll();
          supabaseResponse = NextResponse.next({
            request: {
              headers: requestHeaders,
            },
          });
          previousCookies.forEach((cookie) => supabaseResponse.cookies.set(cookie));
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
          supabaseResponse.headers.set(
            'Cache-Control',
            'private, no-cache, no-store, must-revalidate, max-age=0'
          );
        },
      },
    }
  );

  const maintenancePromise = getMaintenanceStatus(process.env.HONO_BACKEND_URL);
  // Refresh/validate session via getUser() before reading getSession() so /api/auth/me receives the fresh JWT.
  const user = isIwanApi ? null : (await supabase.auth.getUser()).data.user;
  const [
    { data: { session } },
    isMaintenanceMode,
  ] = await Promise.all([
    supabase.auth.getSession(),
    maintenancePromise,
  ]);

  const token = session?.access_token;


  // Single pengguna query to Hono backend
  let pengguna: any = null;
  let penggunaError: any = null;
  let authRejected = false;

  if (token) {
    try {
      const backendBase = process.env.HONO_BACKEND_URL || 'https://manajemenasprak-backend.iflabdev.workers.dev';
      const meRes = await fetch(
        `${backendBase}/api/auth/me?app=manajemenasprak`,
        {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
          signal: AbortSignal.timeout(8000),
        }
      );
      if (meRes.ok) {
        const meData = await meRes.json();
        pengguna = meData.data?.pengguna;
        // Gunakan effectiveRole (role per-app) jika tersedia, fallback ke global role
        if (pengguna && meData.data?.effectiveRole) {
          pengguna.role = meData.data.effectiveRole;
        }
      } else {
        if (meRes.status === 401 || meRes.status === 403) {
          authRejected = true;
        }
        penggunaError = new Error(`Hono returned ${meRes.status}`);
      }
    } catch (error) {
      penggunaError = error;
    }
  }

  if (!isMaintenanceMode && pathname === '/maintenance') {
    return redirectWithCookies(request, supabaseResponse, '/');
  }

  if (isMaintenanceMode && !pathname.startsWith('/api/auth')) {
    const isAdmin = pengguna?.role === 'ADMIN';

    if (!isAdmin && pathname !== '/maintenance' && pathname !== '/login' && !isPrivacyPath) {
      return redirectWithCookies(request, supabaseResponse, '/maintenance');
    }
  }

  if (isIwanApi) {
    if (!token || authRejected) {
      return applySupabaseCookies(
        NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 }),
        supabaseResponse,
      );
    }
    if (!pengguna) {
      return applySupabaseCookies(
        NextResponse.json(
          { ok: false, error: 'Authentication service unavailable' },
          { status: 503 },
        ),
        supabaseResponse,
      );
    }
    {
      const apiRole = pengguna.role as Role | undefined;
      const apiStatus = (pengguna.status || 'ACTIVE') as 'PENDING' | 'ACTIVE' | 'REJECTED';
      if (!apiRole || pengguna.deleted_at || apiStatus !== 'ACTIVE') {
        return applySupabaseCookies(
          NextResponse.json(
            { ok: false, error: 'Forbidden: Account is not active' },
            { status: 403 },
          ),
          supabaseResponse,
        );
      }

      const { data: apiAalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      const needsAal2Upgrade = apiAalData?.currentLevel === 'aal1' && apiAalData?.nextLevel === 'aal2';
      let requiresEnforcedMfa = false;
      if (!needsAal2Upgrade && isMfaRequiredForRole(apiRole) && apiAalData?.currentLevel !== 'aal2') {
        const { data: { user: verifiedUser } } = await supabase.auth.getUser();
        requiresEnforcedMfa = isMfaRequiredForUser(verifiedUser, apiRole);
      }
      if (needsAal2Upgrade || requiresEnforcedMfa) {
        return applySupabaseCookies(
          NextResponse.json(
            { ok: false, error: 'Forbidden: Two-Factor Authentication (AAL2) required' },
            { status: 403 },
          ),
          supabaseResponse,
        );
      }
    }

    const upstream = await proxyIwanRequest(
      request,
      token,
      process.env.HONO_BACKEND_URL || 'https://manajemenasprak-backend.iflabdev.workers.dev',
    );
    const response = new NextResponse(upstream.body, {
      status: upstream.status,
      headers: upstream.headers,
    });
    return applySupabaseCookies(response, supabaseResponse);
  }

  if (pathname.startsWith('/api/')) {
    if (!user || !pengguna) {
      return applySupabaseCookies(
        NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
        supabaseResponse,
      );
    }

    const apiRole = pengguna?.role as Role | undefined;
    const apiStatus = (pengguna?.status || 'ACTIVE') as 'PENDING' | 'ACTIVE' | 'REJECTED';

    if (!apiRole || pengguna?.deleted_at || apiStatus !== 'ACTIVE') {
      return applySupabaseCookies(
        NextResponse.json(
          { error: 'Forbidden: Account is not active' },
          { status: 403 },
        ),
        supabaseResponse,
      );
    }

    const { data: apiAalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (
      (apiAalData?.currentLevel === 'aal1' && apiAalData?.nextLevel === 'aal2') ||
      (isMfaRequiredForUser(user, apiRole) && apiAalData?.currentLevel !== 'aal2')
    ) {
      return applySupabaseCookies(
        NextResponse.json(
          { error: 'Forbidden: Two-Factor Authentication (AAL2) required' },
          { status: 403 },
        ),
        supabaseResponse,
      );
    }

    // Simpan auth user ke header agar forwardToHono tidak perlu re-auth
    if (token) {
      const authUser = { id: user.id, email: user.email ?? '', token, pengguna };
      requestHeaders.set('x-auth-user', await signAuthHeader(authUser));
    }
    const apiResponse = NextResponse.next({ request: { headers: requestHeaders } });
    return applySupabaseCookies(apiResponse, supabaseResponse);
  }

  if (isPublicPath(pathname)) {
    if (user && pengguna && (pathname === AUTH_CONFIG.paths.login || pathname === AUTH_CONFIG.paths.maintenance)) {
    } else {
      return supabaseResponse;
    }
  }

  if (!user || !pengguna) {
    return redirectWithCookies(request, supabaseResponse, AUTH_CONFIG.paths.login);
  }

  if (penggunaError) {
    console.error('[Middleware] Pengguna query failed:', penggunaError);
  }

  const role = pengguna?.role as Role | undefined;
  const status = (pengguna?.status || 'ACTIVE') as 'PENDING' | 'ACTIVE' | 'REJECTED';

  if (status === 'PENDING') {
    if (pathname !== AUTH_CONFIG.paths.pendingApproval) {
      return redirectWithCookies(request, supabaseResponse, AUTH_CONFIG.paths.pendingApproval);
    }
    return supabaseResponse;
  }

  if (status === 'REJECTED') {
    if (pathname !== AUTH_CONFIG.paths.rejected) {
      return redirectWithCookies(request, supabaseResponse, AUTH_CONFIG.paths.rejected);
    }
    return supabaseResponse;
  }

  if (status === 'ACTIVE') {
    const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

    if (aalData?.currentLevel === 'aal1' && aalData?.nextLevel === 'aal2') {
      if (pathname !== AUTH_CONFIG.paths.verify2fa) {
        return redirectWithCookies(request, supabaseResponse, AUTH_CONFIG.paths.verify2fa);
      }
      return supabaseResponse;
    }

    if (isMfaRequiredForUser(user, role) && aalData?.nextLevel !== 'aal2') {
      if (pathname !== AUTH_CONFIG.paths.setup2fa) {
        return redirectWithCookies(request, supabaseResponse, AUTH_CONFIG.paths.setup2fa);
      }
      return supabaseResponse;
    }
    if (
      (pathname === AUTH_CONFIG.paths.verify2fa || pathname === AUTH_CONFIG.paths.setup2fa) &&
      aalData?.currentLevel === 'aal2'
    ) {
      const destination = role ? ROLE_DEFAULT_REDIRECT[role] : '/';
      return redirectWithCookies(request, supabaseResponse, destination);
    }
  }

  if (status === 'ACTIVE' && (pathname === AUTH_CONFIG.paths.pendingApproval || pathname === AUTH_CONFIG.paths.rejected)) {
    const destination = role ? ROLE_DEFAULT_REDIRECT[role] : '/';
    return redirectWithCookies(request, supabaseResponse, destination);
  }

  if (pathname === AUTH_CONFIG.paths.login) {
    const destination = role ? ROLE_DEFAULT_REDIRECT[role] : '/';
    return redirectWithCookies(request, supabaseResponse, destination);
  }

  if (!role || pengguna?.deleted_at) {
    await supabase.auth.signOut();
    return redirectWithCookies(request, supabaseResponse, AUTH_CONFIG.paths.login, (url) => {
      url.searchParams.set('error', 'no-profile');
    });
  }

  if (pathname !== '/welcome' && !hasAccess(role, pathname)) {
    const fallback = ROLE_DEFAULT_REDIRECT[role];
    return redirectWithCookies(request, supabaseResponse, fallback);
  }

  const authUser = {
    id: user.id,
    email: user.email ?? '',
    token: token ?? '',
    pengguna,
  };
  requestHeaders.set('x-auth-user', await signAuthHeader(authUser));

  const finalResponse = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  return applySupabaseCookies(finalResponse, supabaseResponse);
}

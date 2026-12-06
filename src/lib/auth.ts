import { redirect } from 'next/navigation';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { headers as nextHeaders } from 'next/headers';
import { logger } from '@/lib/logger';
import { Role } from '@/config/rbac';
import { AUTH_CONFIG, isMfaRequiredForRole, isMfaRequiredForUser } from '@/config/auth';
import type { Pengguna } from '@/types/database';

export type AuthUser = {
  id: string;
  email: string;
  token: string;
  pengguna: Pengguna;
};

/** Read the auth user embedded by middleware — zero network calls. */
async function getCurrentUserFromHeader(): Promise<AuthUser | null> {
  try {
    const reqHeaders = await nextHeaders();
    const xAuthUser = reqHeaders.get('x-auth-user');
    if (!xAuthUser) return null;
    const decoded = JSON.parse(Buffer.from(xAuthUser, 'base64').toString('utf-8'));
    if (decoded?.id && decoded?.token && decoded?.pengguna) {
      return decoded as AuthUser;
    }
  } catch {
  }
  return null;
}

const BACKEND_URL = process.env.HONO_BACKEND_URL || 'https://manajemenasprak-backend.iflabdev.workers.dev';

export async function getCurrentUser(): Promise<AuthUser | null> {
  const supabase = await createClient();

  // Verify user authenticity with Supabase Auth before reading session.access_token;
  // avoids reading unverified session.user from cookies.
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return null;
  }

  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError || !session?.access_token) {
    return null;
  }

  try {
    const meRes = await fetch(`${BACKEND_URL}/api/auth/me?app=manajemenasprak`, {
      headers: { Authorization: `Bearer ${session.access_token}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(2500),
    });

    if (!meRes.ok) {
      return null;
    }

    const meData = await meRes.json();
    const pengguna = meData.data?.pengguna;

    if (!pengguna || pengguna.deleted_at || (pengguna.status && pengguna.status !== 'ACTIVE')) {
      return null;
    }

    if (meData.data?.effectiveRole) {
      pengguna.role = meData.data.effectiveRole;
    }

    return {
      id: user.id,
      email: user.email ?? '',
      token: session.access_token,
      pengguna: pengguna as Pengguna,
    };
  } catch (error) {
    logger.error('Failed to fetch profile from Hono in auth.ts', { error });
    return null;
  }
}

export async function requireAuth(redirectTo = AUTH_CONFIG.paths.login): Promise<AuthUser> {
  // Fast path: middleware already validated the user and embedded it in the header
  const headerUser = await getCurrentUserFromHeader();
  if (headerUser) return headerUser;

  // Slow path: no header (e.g. called outside a middleware-handled request)
  const user = await getCurrentUser();
  if (!user) redirect(redirectTo);

  return user;
}

export async function requireRole(allowedRoles: Role[], redirectTo = '/'): Promise<AuthUser> {
  const user = await requireAuth();
  if (user.pengguna.deleted_at || (user.pengguna.status && user.pengguna.status !== 'ACTIVE')) {
    redirect(AUTH_CONFIG.paths.login);
  }

  if (!allowedRoles.includes(user.pengguna.role)) {
    logger.warn('Access denied', { userRole: user.pengguna.role, allowedRoles });
    redirect(redirectTo);
  }
  return user;
}

export type RoleGuardResult = { ok: true; user: AuthUser } | { ok: false; response: NextResponse };

export async function requireRoleApi(
  allowedRoles: Role[],
  forbiddenMessage = 'Anda tidak memiliki akses untuk aksi ini'
): Promise<RoleGuardResult> {
  const user = (await getCurrentUserFromHeader()) ?? (await getCurrentUser());
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 }),
    };
  }

  if (user.pengguna.deleted_at || (user.pengguna.status && user.pengguna.status !== 'ACTIVE')) {
    return {
      ok: false,
      response: NextResponse.json({ ok: false, error: 'Akun tidak aktif.' }, { status: 403 }),
    };
  }

  if (!allowedRoles.includes(user.pengguna.role)) {
    return {
      ok: false,
      response: NextResponse.json({ ok: false, error: forbiddenMessage }, { status: 403 }),
    };
  }

  if (isMfaRequiredForRole(user.pengguna.role)) {
    const supabase = await createClient();
    const { data: { user: supabaseUser } } = await supabase.auth.getUser();
    if (isMfaRequiredForUser(supabaseUser, user.pengguna.role)) {
      const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aalData?.currentLevel !== 'aal2') {
        return {
          ok: false,
          response: NextResponse.json(
            { ok: false, error: 'Two-Factor Authentication (AAL2) diperlukan untuk aksi ini.' },
            { status: 403 }
          ),
        };
      }
    }
  }

  return { ok: true, user };
}

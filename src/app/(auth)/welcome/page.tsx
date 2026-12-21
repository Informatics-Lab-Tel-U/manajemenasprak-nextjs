import { Suspense } from 'react';
import { requireAuth } from '@/lib/auth';
import { WelcomeContent } from '@/components/auth/WelcomeContent';

export const dynamic = 'force-dynamic';

export default async function WelcomePage() {
  const user = await requireAuth();
  const displayName =
    user.pengguna?.nama_lengkap || user.email?.split('@')[0] || 'Aslab';

  return (
    <Suspense>
      <WelcomeContent displayName={displayName} role={user.pengguna.role} />
    </Suspense>
  );
}

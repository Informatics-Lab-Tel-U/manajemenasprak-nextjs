import { redirect } from 'next/navigation';
import { requireAuth } from '@/lib/auth';
import { hasAccess, ROLE_DEFAULT_REDIRECT } from '@/config/rbac';
import LmsAuditClientPage from './LmsAuditClientPage';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Audit PJ Modul | Manajemen Asprak',
  description: 'Audit tanggal buka/tutup, grup, dan attempt aktivitas LMS per modul.',
};

export default async function LmsAuditPage() {
  const user = await requireAuth();
  if (!hasAccess(user.pengguna.role, '/jadwal/lms-audit')) {
    redirect(ROLE_DEFAULT_REDIRECT[user.pengguna.role] || '/');
  }
  return <LmsAuditClientPage userRole={user.pengguna.role} />;
}

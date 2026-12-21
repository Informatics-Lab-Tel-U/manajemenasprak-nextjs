import type * as React from 'react';
import {
  AlertTriangle,
  Ban,
  BookOpen,
  Calendar,
  ClipboardCheck,
  DoorOpen,
  FileSpreadsheet,
  FileText,
  Fingerprint,
  FlaskConical,
  GraduationCap,
  HelpCircle,
  Home,
  KeyRound,
  Laptop,
  LayoutGrid,
  Logs,
  Monitor,
  PlusCircle,
  Settings,
  Shield,
  ShieldAlert,
  UserCog,
  Users,
} from 'lucide-react';

export type NavBadge = 'BETA' | 'TEST';

export type NavSubItem = {
  label: string;
  href: string;
  badge?: NavBadge;
};

/** Item tanpa sub-menu: langsung membuka halaman. */
export type NavLeaf = {
  label: string;
  href: string;
  icon: React.ElementType;
  badge?: NavBadge;
};

/** Item dengan sub-menu: hanya membuka/menutup daftar, tidak punya halaman sendiri. */
export type NavParent = {
  label: string;
  icon: React.ElementType;
  items: NavSubItem[];
  badge?: NavBadge;
};

export type NavItem = NavLeaf | NavParent;

export type NavGroup = {
  label: string;
  items: NavItem[];
};

/**
 * Urutan: pekerjaan harian dulu, lalu data akademik, alat, konten, dan terakhir administrasi sistem.
 * Label mengikuti judul halaman yang dibuka. Visibilitas item dikontrol `hasAccess()` dari rbac.ts.
 */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Utama',
    items: [
      { label: 'Beranda', href: '/', icon: Home },
      { label: 'Setup Tahun Ajaran', href: '/onboard', icon: PlusCircle },
    ],
  },
  {
    label: 'Operasional',
    items: [
      {
        label: 'Jadwal',
        icon: Calendar,
        items: [
          { label: 'Jadwal Praktikum', href: '/jadwal' },
          { label: 'Jadwal Pengganti', href: '/jadwal/pengganti' },
          { label: 'Tanggal Modul', href: '/jadwal/modul' },
        ],
      },
      {
        label: 'Audit PJ Modul',
        href: '/jadwal/lms-audit',
        icon: ClipboardCheck,
        badge: 'BETA',
      },
      {
        label: 'Penjagaan',
        icon: Shield,
        items: [
          { label: 'Manajemen Penjagaan', href: '/jadwal-jaga' },
          { label: 'Rekap Penjagaan', href: '/jadwal-jaga/rekap' },
        ],
      },
      {
        label: 'Pelanggaran',
        icon: AlertTriangle,
        items: [
          { label: 'Log Pelanggaran', href: '/pelanggaran' },
          { label: 'Rekap Pelanggaran', href: '/pelanggaran-rekap' },
        ],
      },
    ],
  },
  {
    label: 'Akademik',
    items: [
      { label: 'Data Praktikum', href: '/praktikum', icon: FlaskConical },
      { label: 'Mata Kuliah', href: '/mata-kuliah', icon: BookOpen },
      { label: 'Data Praktikan', href: '/data-praktikan', icon: GraduationCap },
      {
        label: 'Asprak',
        icon: Users,
        items: [
          { label: 'Daftar Asprak', href: '/asprak?tab=data' },
          { label: 'Kode Asprak', href: '/asprak?tab=rules' },
        ],
      },
    ],
  },
  {
    label: 'Alat',
    items: [
      { label: 'Plotting Kursi Caslab', href: '/generator/caslab', icon: LayoutGrid },
      { label: 'Generator Presensi', href: '/generator/presensi', icon: FileSpreadsheet },
      { label: 'Generator Font Fingerprint', href: '/generator/font-generator', icon: Fingerprint },
    ],
  },
  {
    label: 'Konten',
    items: [
      {
        label: 'Blog Lab',
        icon: FileText,
        items: [
          { label: 'Semua Post', href: '/manage-post' },
          { label: 'Kategori & Tag', href: '/manage-post/taxonomy' },
          { label: 'Konfigurasi Web', href: '/manage-post/config' },
        ],
      },
    ],
  },
  {
    label: 'IWAN',
    items: [
      { label: 'Ruangan & Sesi', href: '/iwan/rooms', icon: DoorOpen },
      { label: 'Pemetaan PC', href: '/iwan/devices', icon: Laptop },
      { label: 'Log Kecurangan', href: '/iwan/evidence', icon: ShieldAlert },
      {
        label: 'Pattern & Blokir',
        icon: Ban,
        items: [
          { label: 'Aturan Manual', href: '/iwan/blocklist?tab=manual' },
          { label: 'Feed & Bawaan', href: '/iwan/blocklist?tab=feed' },
          { label: 'Pattern Learning', href: '/iwan/blocklist?tab=learning' },
          { label: 'Tinjauan Domain', href: '/iwan/domain-review' },
        ],
      },
      { label: 'Akses Admin', href: '/iwan/admin-access', icon: KeyRound },
    ],
  },
  {
    label: 'Sistem',
    items: [
      { label: 'Monitoring Lab', href: '/monitoring', icon: Monitor },
      { label: 'Manajemen Akun', href: '/manajemen-akun', icon: UserCog },
      { label: 'Audit Logs', href: '/audit-logs', icon: Logs },
      { label: 'Pengaturan', href: '/pengaturan', icon: Settings },
      { label: 'Panduan Sistem', href: '/panduan', icon: HelpCircle },
    ],
  },
];

export function getNavBadge(href: string): NavBadge | undefined {
  const base = href.split('?')[0];
  for (const group of NAV_GROUPS) {
    for (const item of group.items) {
      if ('items' in item) {
        const sub = item.items.find((s) => s.href.split('?')[0] === base);
        if (sub?.badge) return sub.badge;
      } else if (item.href.split('?')[0] === base) {
        return item.badge;
      }
    }
  }
  return undefined;
}

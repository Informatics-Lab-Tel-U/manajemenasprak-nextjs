'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { AuthBrandingPanel } from '@/components/auth/AuthBrandingPanel';
import { ManasLogo } from '@/components/brand/ManasLogo';
import { ROLE_DEFAULT_REDIRECT, type Role } from '@/config/rbac';
import packageInfo from '../../../package.json';

const ROLE_LABELS: Record<Role, string> = {
  ADMIN: 'Administrator',
  ASLAB: 'Asisten Laboratorium',
  ASPRAK_KOOR: 'Koordinator Asprak',
  ASPRAK: 'Asisten Praktikum',
  MAHASISWA: 'Mahasiswa',
  INTERN: 'Intern',
};

function getSafeNextPath(rawNext: string | null, fallback: string): string {
  if (!rawNext || !rawNext.startsWith('/') || rawNext.startsWith('//')) {
    return fallback;
  }
  if (rawNext === '/welcome' || rawNext.startsWith('/welcome?')) {
    return fallback;
  }
  return rawNext;
}

export function WelcomeContent({
  displayName,
  role,
}: {
  displayName: string;
  role: Role;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isEntering, setIsEntering] = React.useState(false);

  const firstName = displayName.trim().split(/\s+/)[0] || displayName;
  const roleLabel = ROLE_LABELS[role] ?? role;
  const destination = getSafeNextPath(
    searchParams.get('next'),
    ROLE_DEFAULT_REDIRECT[role] || '/'
  );
  const waveText =
    role === 'INTERN'
      ? 'WELCOME\nCASLAB'
      : role === 'ASPRAK' || role === 'ASPRAK_KOOR'
        ? 'WELCOME\nASPRAK'
        : role === 'ADMIN' || role === 'ASLAB'
          ? 'WELCOME\nASLAB'
          : 'WELCOME';

  function handleEnter() {
    setIsEntering(true);
    document.cookie = 'iflab_first_login=; path=/; max-age=0; samesite=lax';
    router.replace(destination);
  }

  return (
    <div className="relative flex flex-col md:flex-row min-h-svh w-full">
      <AuthBrandingPanel pixelText={waveText} />

      <div className="w-full md:w-[48%] lg:w-[40%] shrink-0 bg-background flex flex-col justify-center items-center py-8 z-10 rounded-t-3xl md:rounded-none md:h-dvh shadow-[0_-10px_40px_rgba(0,0,0,0.1)] md:shadow-none">
        <div className="p-6 w-full max-w-md lg:w-[80%] flex flex-col gap-6">
          <div className="flex items-center gap-2.5">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border bg-white p-1 shadow-xs">
              <ManasLogo className="size-full" />
            </div>
            <div className="flex flex-col leading-tight">
              <span className="text-sm font-semibold tracking-tight">Manajemen Asprak</span>
              <span className="text-xs text-muted-foreground">Informatics Laboratory</span>
            </div>
          </div>

          <div className="flex flex-col gap-6">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">
                Selamat Datang, {firstName}
              </h2>
              <p className="text-sm text-muted-foreground mt-1">{roleLabel}</p>
            </div>

            <Card className="bg-transparent border border-border shadow-none">
              <CardContent className="flex flex-col gap-5">
                <Button onClick={handleEnter} disabled={isEntering} className="w-full">
                  Masuk ke Manajemen Asprak
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      <div className="absolute bottom-4 right-4 md:bottom-6 md:left-8 md:right-auto z-50 text-[10px] md:text-xs font-mono font-semibold text-muted-foreground/50 pointer-events-none">
        v{packageInfo.version}
      </div>
    </div>
  );
}

'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { NAV_GROUPS } from '@/config/navigation';

type BreadcrumbNode = {
  label: string;
  href?: string;
};

type NavCandidate = {
  basePath: string;
  query?: string;
  trail: BreadcrumbNode[];
};

const SUBPAGE_LABELS: Record<string, string> = {
  '/onboard/asprak': 'Asprak',
  '/onboard/jadwal': 'Jadwal',
  '/onboard/tahun-ajaran-baru': 'Tahun Ajaran Baru',
  '/manage-post/create': 'Buat Post',
};

const UUID_OR_NUMBER_RE = /^[0-9a-f-]{8,}$|^\d+$/i;

function buildNavCandidates(): NavCandidate[] {
  const candidates: NavCandidate[] = [];

  for (const group of NAV_GROUPS) {
    for (const item of group.items) {
      if ('items' in item) {
        for (const sub of item.items) {
          const [basePath, query] = sub.href.split('?');
          candidates.push({
            basePath,
            query,
            trail: [
              { label: group.label },
              { label: item.label },
              { label: sub.label, href: sub.href },
            ],
          });
        }
      } else {
        const [basePath, query] = item.href.split('?');
        candidates.push({
          basePath,
          query,
          trail: [{ label: group.label }, { label: item.label, href: item.href }],
        });
      }
    }
  }

  return candidates;
}

const NAV_CANDIDATES = buildNavCandidates();

function matchesQuery(query: string, searchParams: ReturnType<typeof useSearchParams>): boolean {
  if (!searchParams) return false;
  const required = new URLSearchParams(query);
  for (const [key, value] of required.entries()) {
    if (searchParams.get(key) !== value) return false;
  }
  return true;
}

function resolveSubpageLabel(pathname: string, remainder: string): string {
  const mapped = SUBPAGE_LABELS[pathname];
  if (mapped) return mapped;

  const segments = remainder.split('/').filter(Boolean);
  const last = segments[segments.length - 1];
  if (!last) return 'Detail';
  if (last === 'edit') return 'Edit';
  if (UUID_OR_NUMBER_RE.test(last)) return 'Detail';

  return last
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function resolveBreadcrumbTrail(
  pathname: string,
  searchParams: ReturnType<typeof useSearchParams>
): BreadcrumbNode[] {
  const exactMatches = NAV_CANDIDATES.filter((c) => c.basePath === pathname);

  if (exactMatches.length > 0) {
    const queryMatch = exactMatches.find((c) => c.query && matchesQuery(c.query, searchParams));
    if (queryMatch) return queryMatch.trail;

    const plainMatch = exactMatches.find((c) => !c.query);
    if (plainMatch) return plainMatch.trail;

    // Route has tab variants in the sidebar, but URL has no matching query param.
    return exactMatches[0].trail.slice(0, -1);
  }

  const prefixMatch = NAV_CANDIDATES.filter(
    (c) => c.basePath !== '/' && pathname.startsWith(c.basePath + '/')
  ).sort((a, b) => b.basePath.length - a.basePath.length)[0];

  if (prefixMatch) {
    const remainder = pathname.slice(prefixMatch.basePath.length);
    return [...prefixMatch.trail, { label: resolveSubpageLabel(pathname, remainder) }];
  }

  return [{ label: 'Beranda', href: '/' }];
}

export function AppBreadcrumb() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const trail = resolveBreadcrumbTrail(pathname, searchParams);
  const lastIndex = trail.length - 1;

  return (
    <Breadcrumb className="flex-1 min-w-0">
      <BreadcrumbList className="flex-nowrap">
        {trail.map((node, index) => {
          const isLast = index === lastIndex;
          const key = `${node.label}-${index}`;

          return (
            <React.Fragment key={key}>
              {index > 0 && <BreadcrumbSeparator className="hidden sm:inline-flex shrink-0" />}
              <BreadcrumbItem className={isLast ? 'min-w-0' : 'hidden sm:inline-flex shrink-0'}>
                {isLast ? (
                  <BreadcrumbPage className="font-medium truncate">{node.label}</BreadcrumbPage>
                ) : node.href ? (
                  <BreadcrumbLink asChild className="truncate">
                    <Link prefetch={false} href={node.href}>
                      {node.label}
                    </Link>
                  </BreadcrumbLink>
                ) : (
                  <span className="truncate">{node.label}</span>
                )}
              </BreadcrumbItem>
            </React.Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}

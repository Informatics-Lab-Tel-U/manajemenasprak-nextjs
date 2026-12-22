'use client';

import * as React from 'react';
import { ManasLogo } from '@/components/brand/ManasLogo';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import {
  ChevronRight,
} from 'lucide-react';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarMenuSub,
  SidebarMenuSubItem,
  SidebarMenuSubButton,
} from '@/components/ui/sidebar';
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from '@/components/ui/collapsible';
import { AccountSwitcher } from '../sidebar/AccountSwitcher';
import type { Role } from '@/config/rbac';
import { hasAccess } from '@/config/rbac';
import { NAV_GROUPS } from '@/config/navigation';
import { NavBadgePill } from '@/components/layout/NavBadgePill';

type AppSidebarProps = React.ComponentProps<typeof Sidebar> & {
  user: {
    nama: string;
    email: string;
    role: Role;
  };
};

type NavMatchCandidate = {
  href: string;
  basePath: string;
  query?: string;
  parentLabel?: string;
};

function matchesQuery(query: string, searchParams: ReturnType<typeof useSearchParams>): boolean {
  if (!searchParams) return false;
  const required = new URLSearchParams(query);
  for (const [key, value] of required.entries()) {
    if (searchParams.get(key) !== value) return false;
  }
  return true;
}

function resolveActiveNav(
  candidates: NavMatchCandidate[],
  pathname: string,
  searchParams: ReturnType<typeof useSearchParams>
): { activeHref: string | null; activeParent: string | null } {
  const exactMatches = candidates.filter((c) => c.basePath === pathname);

  if (exactMatches.length > 0) {
    const queryMatch = exactMatches.find((c) => c.query && matchesQuery(c.query, searchParams));
    if (queryMatch) {
      return { activeHref: queryMatch.href, activeParent: queryMatch.parentLabel ?? null };
    }

    const plainMatch = exactMatches.find((c) => !c.query);
    if (plainMatch) {
      return { activeHref: plainMatch.href, activeParent: plainMatch.parentLabel ?? null };
    }

    return { activeHref: null, activeParent: exactMatches[0].parentLabel ?? null };
  }

  const prefixMatch = candidates
    .filter((c) => c.basePath !== '/' && pathname.startsWith(c.basePath + '/'))
    .sort((a, b) => b.basePath.length - a.basePath.length)[0];

  if (prefixMatch) {
    return { activeHref: prefixMatch.href, activeParent: prefixMatch.parentLabel ?? null };
  }

  return { activeHref: null, activeParent: null };
}

export function AppSidebar({ user, ...props }: AppSidebarProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const visibleNavGroups = NAV_GROUPS.map((group) => {
    const visibleItems = group.items.filter((item) => {
      if ('items' in item) {
        return item.items.some((sub) => hasAccess(user.role, sub.href));
      }
      return hasAccess(user.role, item.href);
    });
    return { ...group, items: visibleItems };
  }).filter((group) => group.items.length > 0);

  const candidates: NavMatchCandidate[] = [];
  for (const group of visibleNavGroups) {
    for (const item of group.items) {
      if ('items' in item) {
        for (const sub of item.items) {
          if (!hasAccess(user.role, sub.href)) continue;
          const [basePath, query] = sub.href.split('?');
          candidates.push({ href: sub.href, basePath, query, parentLabel: item.label });
        }
      } else {
        const [basePath, query] = item.href.split('?');
        candidates.push({ href: item.href, basePath, query });
      }
    }
  }

  const { activeHref, activeParent } = resolveActiveNav(candidates, pathname, searchParams);

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              asChild
              className="group-data-[collapsible=icon]:!p-0"
            >
              <Link prefetch={false} href="/" className="flex items-center gap-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:gap-0">
                <div className="flex aspect-square bg-white size-8 items-center justify-center rounded-lg shrink-0 p-1">
                  <ManasLogo className="size-full" />
                </div>
                <div className="grid flex-1 text-left text-sm leading-tight min-w-0 transition-opacity duration-200 group-data-[collapsible=icon]:opacity-0">
                  <span className="truncate font-semibold">
                    {user.role === 'ADMIN'
                      ? 'Manajemen Asprak'
                      : user.role === 'ASLAB'
                        ? 'Aslab Portal'
                        : 'Koor Portal'}
                  </span>
                  <span className="truncate text-xs text-muted-foreground">Informatics Lab</span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {visibleNavGroups.map((group) => (
          <SidebarGroup key={group.label}>
            <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => {
                  const Icon = item.icon;

                  if ('items' in item) {
                    const isActive = activeParent === item.label;
                    const visibleSubItems = item.items.filter((sub) =>
                      hasAccess(user.role, sub.href)
                    );

                    return (
                      <Collapsible
                        key={item.label}
                        defaultOpen={isActive}
                        className="group/collapsible"
                        asChild
                      >
                        <SidebarMenuItem>
                          <CollapsibleTrigger asChild>
                            <SidebarMenuButton tooltip={item.label} isActive={isActive}>
                              <Icon />
                              <span>{item.label}</span>
                              <NavBadgePill
                                badge={item.badge}
                                className="ml-auto group-data-[collapsible=icon]:hidden"
                              />
                              <ChevronRight
                                className={`${item.badge ? 'ml-1' : 'ml-auto'} transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90`}
                              />
                            </SidebarMenuButton>
                          </CollapsibleTrigger>
                          <CollapsibleContent>
                            <SidebarMenuSub>
                              {visibleSubItems.map((subItem) => {
                                const isSubActive = activeHref === subItem.href;

                                return (
                                  <SidebarMenuSubItem key={subItem.href}>
                                    <SidebarMenuSubButton asChild isActive={isSubActive}>
                                      <Link prefetch={false} href={subItem.href} className="flex items-center w-full">
                                        <span className="truncate">{subItem.label}</span>
                                        <NavBadgePill
                                          badge={subItem.badge}
                                          className="ml-auto group-data-[collapsible=icon]:hidden"
                                        />
                                      </Link>
                                    </SidebarMenuSubButton>
                                  </SidebarMenuSubItem>
                                );
                              })}
                            </SidebarMenuSub>
                          </CollapsibleContent>
                        </SidebarMenuItem>
                      </Collapsible>
                    );
                  }

                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        asChild
                        isActive={activeHref === item.href}
                        tooltip={item.label}
                      >
                        <Link prefetch={false} href={item.href} className="flex items-center w-full">
                          <Icon />
                          <span className="truncate">{item.label}</span>
                          <NavBadgePill
                            badge={item.badge}
                            className="ml-auto group-data-[collapsible=icon]:hidden"
                          />
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter>
        <AccountSwitcher nama={user.nama} email={user.email} role={user.role} />
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}

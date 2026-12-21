import { Badge } from '@/components/ui/badge';
import type { NavBadge } from '@/config/navigation';
import { cn } from '@/lib/utils';

export function NavBadgePill({
  badge,
  size = 'sm',
  className,
}: {
  badge?: NavBadge;
  size?: 'sm' | 'md';
  className?: string;
}) {
  if (!badge) return null;
  return (
    <Badge
      variant={badge === 'BETA' ? 'secondary' : 'outline'}
      className={cn(
        'font-medium shrink-0',
        size === 'md'
          ? 'px-2 py-0.5 text-xs leading-5'
          : 'px-1.5 py-0 text-[10px] leading-4',
        className
      )}
    >
      {badge}
    </Badge>
  );
}

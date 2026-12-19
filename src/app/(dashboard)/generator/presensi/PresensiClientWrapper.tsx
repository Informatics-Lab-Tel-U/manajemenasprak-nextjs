'use client';

import dynamic from 'next/dynamic';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

const PresensiGeneratorClient = dynamic(() => import('./PresensiGeneratorClient'), {
  ssr: false,
  loading: () => (
    <div className="grid w-full grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
      <div className="space-y-4 lg:col-span-7">
        <Card className="bg-transparent shadow-none border-border py-5 gap-4">
          <CardHeader className="px-5">
            <Skeleton className="h-5 w-52" />
          </CardHeader>
          <CardContent className="grid gap-4 px-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-9 w-full" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-9 w-full" />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-9 w-full" />
            </div>
          </CardContent>
        </Card>
      </div>
      <div className="lg:col-span-5">
        <Card className="bg-transparent shadow-none border-border py-5 gap-4">
          <CardHeader className="px-5">
            <Skeleton className="h-5 w-48" />
          </CardHeader>
          <CardContent className="space-y-3 px-5">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
          </CardContent>
        </Card>
      </div>
    </div>
  ),
});

export function PresensiClientWrapper() {
  return <PresensiGeneratorClient />;
}

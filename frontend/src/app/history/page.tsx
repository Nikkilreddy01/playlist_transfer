'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Download, History as HistoryIcon } from 'lucide-react';
import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/shared/empty-state';
import { StatusBadge } from '@/components/dashboard/status-badge';
import { PROVIDERS } from '@/lib/providers-meta';
import { formatRelativeTime } from '@/lib/utils';

export default function HistoryPage() {
  const { data, isLoading } = useQuery({ queryKey: ['history'], queryFn: api.history });

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Transfer history</h1>
        <p className="text-muted-foreground">Every transfer you&apos;ve run, with downloadable reports.</p>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : !data || data.length === 0 ? (
        <EmptyState icon={HistoryIcon} title="No transfers yet" description="Once you run a transfer, it'll show up here." />
      ) : (
        <Card className="overflow-hidden p-0">
          <div className="divide-y divide-white/5">
            {data.map((transfer) => (
              <div key={transfer.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <Link href={`/transfer/${transfer.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="flex items-center gap-1.5 text-sm font-medium">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: PROVIDERS[transfer.sourceAccount!.provider].color }} />
                    {PROVIDERS[transfer.sourceAccount!.provider].name}
                    <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: PROVIDERS[transfer.destinationAccount!.provider].color }} />
                    {PROVIDERS[transfer.destinationAccount!.provider].name}
                  </div>
                  <span className="truncate text-sm text-muted-foreground">{transfer.sourcePlaylistName}</span>
                </Link>
                <div className="flex shrink-0 items-center gap-4">
                  <span className="text-xs text-muted-foreground">{transfer.transferredSongs}/{transfer.totalSongs} songs</span>
                  <span className="text-xs text-muted-foreground">{formatRelativeTime(transfer.createdAt)}</span>
                  <StatusBadge status={transfer.status} />
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" asChild>
                      <a href={api.historyExportUrl(transfer.id, 'csv')} download aria-label="Download CSV report">
                        <Download className="h-4 w-4" />
                      </a>
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

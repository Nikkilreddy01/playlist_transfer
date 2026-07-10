'use client';

import { useEffect, useMemo } from 'react';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowRight, CheckCircle2, Download, RefreshCw, XCircle } from 'lucide-react';
import { api } from '@/lib/api';
import { useTransferSocket } from '@/lib/socket';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/dashboard/status-badge';
import { TransferProgressCard } from '@/components/transfer/transfer-progress-card';
import { ReviewItemRow } from '@/components/transfer/review-item-row';
import { EmptyState } from '@/components/shared/empty-state';
import { PROVIDERS } from '@/lib/providers-meta';

const ACTIVE_STATUSES = new Set(['PENDING', 'MATCHING', 'TRANSFERRING']);

export default function TransferDetailPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();

  const { data: transfer, isLoading } = useQuery({
    queryKey: ['transfer', id],
    queryFn: () => api.getTransfer(id),
    refetchInterval: (query) => (query.state.data && ACTIVE_STATUSES.has(query.state.data.status) ? 4000 : false),
  });

  const { progress, completed, syncEvent } = useTransferSocket(id);

  useEffect(() => {
    if (completed) {
      queryClient.invalidateQueries({ queryKey: ['transfer', id] });
      toast.success(completed.status === 'COMPLETED' ? 'Transfer complete!' : 'Transfer finished with some errors');
    }
  }, [completed, id, queryClient]);

  useEffect(() => {
    if (syncEvent) {
      queryClient.invalidateQueries({ queryKey: ['transfer', id] });
      toast(`Sync check: +${syncEvent.added} added${syncEvent.removed ? `, -${syncEvent.removed} removed` : ''}`);
    }
  }, [syncEvent, id, queryClient]);

  const cancel = useMutation({
    mutationFn: () => api.cancelTransfer(id),
    onSuccess: () => {
      toast('Transfer cancelled');
      queryClient.invalidateQueries({ queryKey: ['transfer', id] });
    },
  });

  const setSync = useMutation({
    mutationFn: (enabled: boolean) => api.setSync(id, enabled),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transfer', id] });
      toast.success('Sync setting updated');
    },
  });

  const etaLabel = useMemo(() => {
    if (!transfer?.startedAt || !progress || progress.percent <= 0 || progress.percent >= 100) return null;
    const elapsedMs = Date.now() - new Date(transfer.startedAt).getTime();
    const remainingMs = (elapsedMs * (100 - progress.percent)) / progress.percent;
    const remainingMin = Math.max(1, Math.round(remainingMs / 60_000));
    return `~${remainingMin} min remaining`;
  }, [transfer?.startedAt, progress]);

  if (isLoading || !transfer) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col gap-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  const isActive = ACTIVE_STATUSES.has(transfer.status);
  const reviewItems = (transfer.items ?? []).filter((i) => i.status === 'NEEDS_REVIEW' || i.status === 'FAILED');

  const percent = progress?.percent ?? Math.round(((transfer.transferredSongs + transfer.failedSongs) / Math.max(transfer.totalSongs, 1)) * 100);
  const transferredSongs = progress?.transferredSongs ?? transfer.transferredSongs;
  const failedSongs = progress?.failedSongs ?? transfer.failedSongs;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span style={{ color: PROVIDERS[transfer.sourceAccount!.provider].color }}>
            {PROVIDERS[transfer.sourceAccount!.provider].name}
          </span>
          <ArrowRight className="h-3.5 w-3.5" />
          <span style={{ color: PROVIDERS[transfer.destinationAccount!.provider].color }}>
            {PROVIDERS[transfer.destinationAccount!.provider].name}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold tracking-tight">{transfer.sourcePlaylistName}</h1>
          <StatusBadge status={transfer.status} />
        </div>
      </div>

      {isActive ? (
        <TransferProgressCard
          percent={percent}
          transferredSongs={transferredSongs}
          failedSongs={failedSongs}
          totalSongs={transfer.totalSongs}
          currentSong={progress?.currentSong ?? null}
          etaLabel={etaLabel}
          onCancel={() => cancel.mutate()}
        />
      ) : (
        <Card>
          <CardHeader className="flex-row items-center gap-3 space-y-0">
            {transfer.status === 'COMPLETED' ? (
              <CheckCircle2 className="h-6 w-6 text-success" />
            ) : (
              <XCircle className="h-6 w-6 text-destructive" />
            )}
            <div>
              <CardTitle>
                {transfer.status === 'COMPLETED' && 'Transfer complete'}
                {transfer.status === 'COMPLETED_WITH_ERRORS' && 'Completed with some errors'}
                {transfer.status === 'FAILED' && 'Transfer failed'}
                {transfer.status === 'CANCELLED' && 'Transfer cancelled'}
              </CardTitle>
              <CardDescription>
                {transfer.transferredSongs} of {transfer.totalSongs} songs transferred
                {transfer.failedSongs > 0 && `, ${transfer.failedSongs} failed`}
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <RefreshCw className="h-4 w-4 text-accent" />
              <div>
                <p className="text-sm font-medium">Keep in sync</p>
                <p className="text-xs text-muted-foreground">Automatically mirror future changes hourly.</p>
              </div>
              <Switch checked={transfer.syncEnabled} onCheckedChange={(v) => setSync.mutate(v)} />
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" asChild>
                <a href={api.historyExportUrl(transfer.id, 'csv')} download>
                  <Download className="h-3.5 w-3.5" /> CSV
                </a>
              </Button>
              <Button variant="outline" size="sm" asChild>
                <a href={api.historyExportUrl(transfer.id, 'json')} download>
                  <Download className="h-3.5 w-3.5" /> JSON
                </a>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Needs review ({reviewItems.length})</CardTitle>
          <CardDescription>Low-confidence or failed matches — retry, search manually, or skip.</CardDescription>
        </CardHeader>
        <CardContent>
          {reviewItems.length === 0 ? (
            <EmptyState icon={CheckCircle2} title="Nothing to review" description="Every song matched with high confidence." />
          ) : (
            <div className="flex flex-col gap-3">
              {reviewItems.map((item) => (
                <ReviewItemRow key={item.id} transferId={transfer.id} item={item} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

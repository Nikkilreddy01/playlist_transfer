'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowRight, Loader2, RotateCw, SearchCheck, SkipForward } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfidenceBadge } from './confidence-badge';
import { ManualSearchDialog } from './manual-search-dialog';
import { api } from '@/lib/api';
import { TransferItem } from '@/lib/types';

export function ReviewItemRow({ transferId, item }: { transferId: string; item: TransferItem }) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const queryClient = useQueryClient();

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['transfer', transferId] });

  const retry = useMutation({
    mutationFn: () => api.retryItem(transferId, item.id),
    onSuccess: () => {
      toast.success('Retried');
      invalidate();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Retry failed'),
  });

  const skip = useMutation({
    mutationFn: () => api.skipItem(transferId, item.id),
    onSuccess: () => {
      toast('Skipped');
      invalidate();
    },
  });

  return (
    <div className="flex flex-col gap-3 rounded-xl bg-white/5 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{item.sourceTrack.title}</p>
          <p className="truncate text-xs text-muted-foreground">{item.sourceTrack.artist}</p>
        </div>
        {item.matchedTrack && (
          <>
            <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm">{item.matchedTrack.title}</p>
              <p className="truncate text-xs text-muted-foreground">{item.matchedTrack.artist}</p>
            </div>
          </>
        )}
        <ConfidenceBadge score={item.confidenceScore} />
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <Button size="sm" variant="outline" onClick={() => retry.mutate()} disabled={retry.isPending}>
          {retry.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCw className="h-3.5 w-3.5" />}
          Retry
        </Button>
        <Button size="sm" variant="outline" onClick={() => setDialogOpen(true)}>
          <SearchCheck className="h-3.5 w-3.5" /> Manual search
        </Button>
        <Button size="sm" variant="ghost" onClick={() => skip.mutate()} disabled={skip.isPending}>
          <SkipForward className="h-3.5 w-3.5" /> Skip
        </Button>
      </div>

      <ManualSearchDialog open={dialogOpen} onOpenChange={setDialogOpen} transferId={transferId} item={item} />
    </div>
  );
}

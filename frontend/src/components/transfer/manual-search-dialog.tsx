'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Loader2, Search } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { Track, TransferItem } from '@/lib/types';
import { formatDuration } from '@/lib/utils';

export function ManualSearchDialog({
  open,
  onOpenChange,
  transferId,
  item,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transferId: string;
  item: TransferItem;
}) {
  const [query, setQuery] = useState(`${item.sourceTrack.artist} - ${item.sourceTrack.title}`);
  const [results, setResults] = useState<Track[]>([]);
  const queryClient = useQueryClient();

  const search = useMutation({
    mutationFn: () => api.searchForItem(transferId, query),
    onSuccess: setResults,
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Search failed'),
  });

  const pick = useMutation({
    mutationFn: (track: Track) => api.manualMatch(transferId, item.id, track),
    onSuccess: () => {
      toast.success('Track replaced');
      queryClient.invalidateQueries({ queryKey: ['transfer', transferId] });
      onOpenChange(false);
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Failed to add track'),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Find a replacement</DialogTitle>
          <DialogDescription>
            Searching for &ldquo;{item.sourceTrack.title}&rdquo; by {item.sourceTrack.artist}
          </DialogDescription>
        </DialogHeader>

        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            search.mutate();
          }}
        >
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Artist - Title" />
          <Button type="submit" disabled={search.isPending}>
            {search.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
          </Button>
        </form>

        <div className="flex max-h-80 flex-col gap-1 overflow-y-auto">
          {results.length === 0 && !search.isPending && (
            <p className="py-6 text-center text-sm text-muted-foreground">Search to see candidates.</p>
          )}
          {results.map((track) => (
            <button
              key={track.providerTrackId}
              onClick={() => pick.mutate(track)}
              disabled={pick.isPending}
              className="flex items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-white/5 disabled:opacity-50"
            >
              <div className="min-w-0">
                <p className="truncate font-medium">{track.title}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {track.artist}
                  {track.album ? ` · ${track.album}` : ''}
                </p>
              </div>
              {track.durationMs && (
                <span className="ml-3 shrink-0 text-xs text-muted-foreground">{formatDuration(track.durationMs)}</span>
              )}
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

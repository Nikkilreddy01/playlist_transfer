'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, ListMusic } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/shared/empty-state';
import { PlaylistCard } from './playlist-card';
import { api } from '@/lib/api';
import { Playlist } from '@/lib/types';

export function PlaylistGrid({
  accountId,
  selectedId,
  onSelect,
}: {
  accountId: string;
  selectedId?: string;
  onSelect: (playlist: Playlist) => void;
}) {
  const [search, setSearch] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['playlists', accountId],
    queryFn: () => api.playlists(accountId),
  });

  const filtered = (data ?? []).filter((p) => p.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="flex flex-col gap-4">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search playlists..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="aspect-[3/4] w-full rounded-2xl" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState icon={ListMusic} title="No playlists found" description="Try a different search, or check this account has playlists." />
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
          {filtered.map((playlist) => (
            <PlaylistCard
              key={playlist.id}
              playlist={playlist}
              selected={playlist.id === selectedId}
              onSelect={() => onSelect(playlist)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

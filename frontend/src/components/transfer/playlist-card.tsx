import Image from 'next/image';
import { Music2 } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { cn, formatDuration } from '@/lib/utils';
import { Playlist } from '@/lib/types';

export function PlaylistCard({
  playlist,
  selected,
  onSelect,
}: {
  playlist: Playlist;
  selected?: boolean;
  onSelect: () => void;
}) {
  return (
    <Card
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelect()}
      className={cn(
        'glass-hover group flex cursor-pointer flex-col overflow-hidden p-0 transition-all hover:-translate-y-0.5 hover:border-primary/40',
        selected && 'border-primary ring-1 ring-primary',
      )}
    >
      <div className="relative aspect-square w-full bg-secondary">
        {playlist.coverImageUrl ? (
          <Image
            src={playlist.coverImageUrl}
            alt={playlist.name}
            fill
            sizes="(max-width: 768px) 50vw, 25vw"
            className="object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-muted-foreground">
            <Music2 className="h-8 w-8" />
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <p className="truncate text-sm font-medium">{playlist.name}</p>
        <p className="truncate text-xs text-muted-foreground">{playlist.ownerName ?? 'You'}</p>
        <p className="mt-auto text-xs text-muted-foreground">
          {playlist.trackCount} songs
          {playlist.totalDurationMs > 0 && ` · ${formatDuration(playlist.totalDurationMs)}`}
        </p>
      </div>
    </Card>
  );
}

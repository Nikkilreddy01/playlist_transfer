import Link from 'next/link';
import { ArrowRight, History } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/shared/empty-state';
import { StatusBadge } from './status-badge';
import { PROVIDERS } from '@/lib/providers-meta';
import { formatRelativeTime } from '@/lib/utils';
import { DashboardStats } from '@/lib/types';

export function RecentActivity({ activity }: { activity: DashboardStats['recentActivity'] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent activity</CardTitle>
        <CardDescription>Your latest transfers across every platform</CardDescription>
      </CardHeader>
      <CardContent>
        {activity.length === 0 ? (
          <EmptyState
            icon={History}
            title="No transfers yet"
            description="Start your first transfer to see it appear here."
          />
        ) : (
          <ul className="flex flex-col divide-y divide-white/5">
            {activity.map((item) => (
              <li key={item.id}>
                <Link
                  href={`/transfer/${item.id}`}
                  className="flex items-center justify-between gap-4 py-3 transition-colors hover:opacity-80"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex items-center gap-1.5 text-sm font-medium">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: PROVIDERS[item.sourceProvider].color }}
                      />
                      {PROVIDERS[item.sourceProvider].name}
                      <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: PROVIDERS[item.destinationProvider].color }}
                      />
                      {PROVIDERS[item.destinationProvider].name}
                    </div>
                    <p className="truncate text-sm text-muted-foreground">{item.playlistName}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="text-xs text-muted-foreground">
                      {item.transferredSongs}/{item.totalSongs} songs
                    </span>
                    <StatusBadge status={item.status} />
                    <span className="hidden text-xs text-muted-foreground sm:inline">
                      {formatRelativeTime(item.createdAt)}
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

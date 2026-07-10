'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeftRight, ListMusic, Percent, Zap } from 'lucide-react';
import { api } from '@/lib/api';
import { StatCard } from '@/components/dashboard/stat-card';
import { ActivityChart } from '@/components/dashboard/activity-chart';
import { RecentActivity } from '@/components/dashboard/recent-activity';
import { ConnectedAccountsSummary } from '@/components/dashboard/connected-accounts-summary';
import { EmptyState } from '@/components/shared/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';

export default function DashboardPage() {
  const { data, isLoading } = useQuery({ queryKey: ['dashboard'], queryFn: api.dashboard });

  if (isLoading) {
    return (
      <div className="grid gap-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (!data || data.connectedAccounts.length === 0) {
    return (
      <EmptyState
        icon={ArrowLeftRight}
        title="Connect a platform to get started"
        description="Link Spotify, Apple Music, or YouTube Music to see your dashboard come to life."
        action={
          <Button asChild className="mt-2">
            <Link href="/connect">Connect a platform</Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground">Your playlist transfer activity at a glance</p>
        </div>
        <Button asChild>
          <Link href="/transfer">
            <ArrowLeftRight className="h-4 w-4" /> New transfer
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={ArrowLeftRight} label="Total transfers" value={String(data.totalTransfers)} />
        <StatCard icon={ListMusic} label="Songs transferred" value={data.totalSongsTransferred.toLocaleString()} />
        <StatCard icon={Percent} label="Success rate" value={`${data.successRate}%`} accent="text-success" />
        <StatCard icon={Zap} label="Active transfers" value={String(data.activeTransfers)} accent="text-accent" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ActivityChart data={data.chartData} />
        </div>
        <ConnectedAccountsSummary accounts={data.connectedAccounts} />
      </div>

      <RecentActivity activity={data.recentActivity} />
    </div>
  );
}

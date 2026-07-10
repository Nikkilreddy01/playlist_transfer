'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Plus, RefreshCw, Trash2 } from 'lucide-react';
import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/shared/empty-state';
import { PROVIDERS } from '@/lib/providers-meta';
import { ConnectedAccount } from '@/lib/types';

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const [toRemove, setToRemove] = useState<ConnectedAccount | null>(null);

  const { data: accounts, isLoading } = useQuery({ queryKey: ['connected-accounts'], queryFn: api.connectedAccounts });
  const { data: transfers } = useQuery({ queryKey: ['history'], queryFn: api.history });

  const disconnect = useMutation({
    mutationFn: (id: string) => api.disconnectAccount(id),
    onSuccess: () => {
      toast.success('Account disconnected');
      queryClient.invalidateQueries({ queryKey: ['connected-accounts'] });
      setToRemove(null);
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : 'Failed to disconnect'),
  });

  const setSync = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) => api.setSync(id, enabled),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['history'] });
      toast.success('Sync setting updated');
    },
  });

  const syncedTransfers = (transfers ?? []).filter((t) => t.syncEnabled);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground">Manage your connected accounts and sync mode.</p>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>Connected accounts</CardTitle>
            <CardDescription>Disconnecting removes stored tokens immediately.</CardDescription>
          </div>
          <Button asChild size="sm" variant="outline">
            <Link href="/connect">
              <Plus className="h-4 w-4" /> Add platform
            </Link>
          </Button>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {isLoading ? (
            <Skeleton className="h-16 w-full" />
          ) : !accounts || accounts.length === 0 ? (
            <EmptyState icon={Plus} title="No accounts connected" />
          ) : (
            accounts.map((account) => {
              const meta = PROVIDERS[account.provider];
              return (
                <div key={account.id} className="flex items-center justify-between rounded-xl bg-white/5 p-3">
                  <div className="flex items-center gap-3">
                    <Avatar>
                      <AvatarImage src={account.profileImageUrl ?? undefined} alt={meta.name} />
                      <AvatarFallback style={{ backgroundColor: meta.color }} className="text-white">
                        {meta.name[0]}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="text-sm font-medium">{account.profileName ?? meta.name}</p>
                      <p className="text-xs text-muted-foreground">{meta.name}</p>
                    </div>
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => setToRemove(account)} aria-label="Disconnect">
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Active syncs</CardTitle>
          <CardDescription>Playlists that automatically mirror changes from their source.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {syncedTransfers.length === 0 ? (
            <EmptyState icon={RefreshCw} title="No active syncs" description="Enable sync mode from a transfer's page to keep two playlists mirrored." />
          ) : (
            syncedTransfers.map((transfer) => (
              <div key={transfer.id} className="flex items-center justify-between rounded-xl bg-white/5 p-3">
                <div>
                  <p className="text-sm font-medium">{transfer.sourcePlaylistName}</p>
                  <p className="text-xs text-muted-foreground">
                    {PROVIDERS[transfer.sourceAccount!.provider].name} → {PROVIDERS[transfer.destinationAccount!.provider].name}
                  </p>
                </div>
                <Switch checked={transfer.syncEnabled} onCheckedChange={(enabled) => setSync.mutate({ id: transfer.id, enabled })} />
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Dialog open={Boolean(toRemove)} onOpenChange={(open) => !open && setToRemove(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Disconnect {toRemove ? PROVIDERS[toRemove.provider].name : ''}?</DialogTitle>
            <DialogDescription>
              This removes the stored access token. Any playlists already transferred won&apos;t be affected, but
              active syncs using this account will stop.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setToRemove(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={() => toRemove && disconnect.mutate(toRemove.id)} disabled={disconnect.isPending}>
              Disconnect
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

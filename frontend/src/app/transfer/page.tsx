'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowLeft, ArrowRight, Loader2, RefreshCw } from 'lucide-react';
import { api } from '@/lib/api';
import { useTransferWizardStore } from '@/store/transfer-wizard.store';
import { WizardSteps } from '@/components/transfer/wizard-steps';
import { PlatformPicker } from '@/components/transfer/platform-picker';
import { PlaylistGrid } from '@/components/transfer/playlist-grid';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { EmptyState } from '@/components/shared/empty-state';
import { PROVIDERS } from '@/lib/providers-meta';
import { formatDuration } from '@/lib/utils';
import { Users } from 'lucide-react';

export default function TransferWizardPage() {
  const router = useRouter();
  const store = useTransferWizardStore();
  const [starting, setStarting] = useState(false);

  const { data: accounts, isLoading } = useQuery({
    queryKey: ['connected-accounts'],
    queryFn: api.connectedAccounts,
  });

  const createTransfer = useMutation({
    mutationFn: api.createTransfer,
    onSuccess: (transfer) => {
      toast.success('Transfer started');
      store.reset();
      router.push(`/transfer/${transfer.id}`);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Failed to start transfer');
      setStarting(false);
    },
  });

  if (isLoading) return null;

  if (!accounts || accounts.length < 2) {
    return (
      <EmptyState
        icon={Users}
        title="Connect at least two platforms"
        description="You need a source and a destination account connected before you can transfer a playlist."
        action={
          <Button asChild className="mt-2">
            <Link href="/connect">Connect a platform</Link>
          </Button>
        }
      />
    );
  }

  const sourceAccount = accounts.find((a) => a.id === store.sourceAccountId);
  const destinationAccount = accounts.find((a) => a.id === store.destinationAccountId);

  function handleStart() {
    if (!store.sourceAccountId || !store.playlist || !store.destinationAccountId) return;
    setStarting(true);
    createTransfer.mutate({
      sourceAccountId: store.sourceAccountId,
      sourcePlaylistId: store.playlist.id,
      destinationAccountId: store.destinationAccountId,
      syncEnabled: store.syncEnabled,
      syncIntervalMinutes: store.syncIntervalMinutes,
    });
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8">
      <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-bold tracking-tight">New transfer</h1>
        <WizardSteps current={store.step} />
      </div>

      {store.step === 'source' && (
        <Card>
          <CardHeader>
            <CardTitle>Choose a source platform</CardTitle>
            <CardDescription>Pick the account you want to copy a playlist from.</CardDescription>
          </CardHeader>
          <CardContent>
            <PlatformPicker accounts={accounts} selectedId={store.sourceAccountId} onSelect={store.setSourceAccount} />
          </CardContent>
        </Card>
      )}

      {store.step === 'playlist' && sourceAccount && (
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Choose a playlist</CardTitle>
              <CardDescription>From {sourceAccount.profileName ?? PROVIDERS[sourceAccount.provider].name}</CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => store.goTo('source')}>
              <ArrowLeft className="h-4 w-4" /> Change source
            </Button>
          </CardHeader>
          <CardContent>
            <PlaylistGrid accountId={sourceAccount.id} selectedId={store.playlist?.id} onSelect={store.setPlaylist} />
          </CardContent>
        </Card>
      )}

      {store.step === 'destination' && (
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Choose a destination platform</CardTitle>
              <CardDescription>We&apos;ll create a new playlist here.</CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => store.goTo('playlist')}>
              <ArrowLeft className="h-4 w-4" /> Change playlist
            </Button>
          </CardHeader>
          <CardContent>
            <PlatformPicker
              accounts={accounts}
              selectedId={store.destinationAccountId}
              disabledId={store.sourceAccountId ?? undefined}
              onSelect={store.setDestinationAccount}
            />
          </CardContent>
        </Card>
      )}

      {store.step === 'confirm' && sourceAccount && destinationAccount && store.playlist && (
        <Card>
          <CardHeader>
            <CardTitle>Review and start</CardTitle>
            <CardDescription>Double-check the details, then kick off the transfer.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-6">
            <div className="flex items-center justify-between rounded-xl bg-white/5 p-4">
              <div className="flex items-center gap-3">
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-lg text-sm font-bold text-white"
                  style={{ backgroundColor: PROVIDERS[sourceAccount.provider].color }}
                >
                  {PROVIDERS[sourceAccount.provider].name[0]}
                </span>
                <div>
                  <p className="text-sm font-medium">{store.playlist.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {store.playlist.trackCount} songs
                    {store.playlist.totalDurationMs > 0 && ` · ${formatDuration(store.playlist.totalDurationMs)}`}
                  </p>
                </div>
              </div>
              <ArrowRight className="h-5 w-5 text-muted-foreground" />
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <p className="text-sm font-medium">New playlist</p>
                  <p className="text-xs text-muted-foreground">{destinationAccount.profileName ?? PROVIDERS[destinationAccount.provider].name}</p>
                </div>
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-lg text-sm font-bold text-white"
                  style={{ backgroundColor: PROVIDERS[destinationAccount.provider].color }}
                >
                  {PROVIDERS[destinationAccount.provider].name[0]}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-white/5 p-4">
              <div className="flex items-center gap-2">
                <RefreshCw className="h-4 w-4 text-accent" />
                <div>
                  <p className="text-sm font-medium">Keep in sync</p>
                  <p className="text-xs text-muted-foreground">
                    Automatically mirror future changes to this playlist (checked every hour).
                  </p>
                </div>
              </div>
              <Switch checked={store.syncEnabled} onCheckedChange={store.setSyncEnabled} />
            </div>

            <div className="flex justify-between">
              <Button variant="ghost" onClick={() => store.goTo('destination')}>
                <ArrowLeft className="h-4 w-4" /> Back
              </Button>
              <Button onClick={handleStart} disabled={starting} size="lg">
                {starting && <Loader2 className="h-4 w-4 animate-spin" />}
                Start transfer
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

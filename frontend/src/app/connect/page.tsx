'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Check, Loader2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { api } from '@/lib/api';
import { IMPLEMENTED_PROVIDERS, PROVIDERS } from '@/lib/providers-meta';

declare global {
  interface Window {
    MusicKit?: {
      configure: (config: unknown) => Promise<unknown>;
      getInstance: () => { authorize: () => Promise<string> };
    };
  }
}

const MUSICKIT_SRC = 'https://js-cdn.music.apple.com/musickit/v3/musickit.js';

export default function ConnectPage() {
  return (
    <Suspense>
      <ConnectPageInner />
    </Suspense>
  );
}

function ConnectPageInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [connectingApple, setConnectingApple] = useState(false);

  const { data } = useQuery({ queryKey: ['me'], queryFn: api.me, retry: false, throwOnError: false });
  const connectedProviders = new Set(data?.connectedAccounts.map((a) => a.provider));

  useEffect(() => {
    const error = searchParams.get('error');
    if (error) toast.error(`Couldn't connect: ${error.replace(/_/g, ' ')}`);
  }, [searchParams]);

  async function connectAppleMusic() {
    setConnectingApple(true);
    try {
      if (!window.MusicKit) {
        await loadScript(MUSICKIT_SRC);
      }
      const { token } = await api.appleDeveloperToken();
      await window.MusicKit!.configure({
        developerToken: token,
        app: { name: 'Playlist Transfer', build: '1.0.0' },
      });
      const musicUserToken = await window.MusicKit!.getInstance().authorize();
      await api.connectAppleMusic(musicUserToken);
      await queryClient.invalidateQueries({ queryKey: ['me'] });
      toast.success('Apple Music connected');
      router.push('/dashboard?connected=apple-music');
    } catch (err) {
      toast.error(
        err instanceof Error
          ? `Apple Music connection failed: ${err.message}`
          : 'Apple Music connection failed. Make sure APPLE_TEAM_ID/APPLE_KEY_ID/APPLE_PRIVATE_KEY are configured on the backend.',
      );
    } finally {
      setConnectingApple(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8">
      <div className="text-center">
        <h1 className="text-3xl font-bold tracking-tight">Connect your accounts</h1>
        <p className="mt-2 text-muted-foreground">
          Connect as many platforms as you like — you can transfer between any two at any time.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-1">
        {IMPLEMENTED_PROVIDERS.map((key) => {
          const meta = PROVIDERS[key];
          const connected = connectedProviders.has(key);
          return (
            <Card key={key} className="flex items-center justify-between p-5">
              <div className="flex items-center gap-4">
                <span
                  className="flex h-11 w-11 items-center justify-center rounded-xl text-lg font-bold text-white"
                  style={{ backgroundColor: meta.color }}
                >
                  {meta.name[0]}
                </span>
                <div>
                  <p className="font-medium">{meta.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {meta.authMode === 'musickit' ? 'Sign in via MusicKit' : 'OAuth sign-in'}
                  </p>
                </div>
              </div>

              {connected ? (
                <Badge variant="success" className="gap-1">
                  <Check className="h-3 w-3" /> Connected
                </Badge>
              ) : meta.authMode === 'redirect' ? (
                <Button asChild>
                  <a href={api.connectUrl(meta.slug)}>Connect</a>
                </Button>
              ) : (
                <Button onClick={connectAppleMusic} disabled={connectingApple}>
                  {connectingApple && <Loader2 className="h-4 w-4 animate-spin" />}
                  Connect
                </Button>
              )}
            </Card>
          );
        })}
      </div>

      {data?.user && (
        <Button variant="outline" onClick={() => router.push('/dashboard')}>
          Continue to dashboard
        </Button>
      )}
    </div>
  );
}

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load MusicKit JS'));
    document.head.appendChild(script);
  });
}

'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeftRight, LayoutDashboard, History, Settings, Music4, LogOut } from 'lucide-react';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/transfer', label: 'Transfer', icon: ArrowLeftRight },
  { href: '/history', label: 'History', icon: History },
  { href: '/settings', label: 'Settings', icon: Settings },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data } = useQuery({
    queryKey: ['me'],
    queryFn: api.me,
    retry: false,
    throwOnError: false,
  });

  const isAuthed = Boolean(data?.user);

  async function handleLogout() {
    await api.logout();
    queryClient.clear();
    router.push('/');
  }

  return (
    <header className="glass-nav sticky top-0 z-40">
      <div className="container flex h-16 items-center justify-between">
        <Link href={isAuthed ? '/dashboard' : '/'} className="flex items-center gap-2 font-semibold">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-accent">
            <Music4 className="h-4 w-4 text-white" />
          </span>
          Playlist Transfer
        </Link>

        {isAuthed && (
          <nav className="hidden items-center gap-1 md:flex">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = pathname?.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground',
                    active && 'bg-white/10 text-foreground',
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        )}

        <div className="flex items-center gap-3">
          {isAuthed ? (
            <>
              <Avatar className="h-8 w-8">
                <AvatarImage src={data?.user.avatarUrl ?? undefined} alt={data?.user.name ?? 'User'} />
                <AvatarFallback>{(data?.user.name ?? data?.user.email ?? '?')[0]?.toUpperCase()}</AvatarFallback>
              </Avatar>
              <Button variant="ghost" size="icon" onClick={handleLogout} aria-label="Log out">
                <LogOut className="h-4 w-4" />
              </Button>
            </>
          ) : (
            <Button asChild size="sm">
              <Link href="/connect">Get started</Link>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}

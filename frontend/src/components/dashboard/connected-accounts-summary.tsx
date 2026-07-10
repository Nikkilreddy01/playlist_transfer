import Link from 'next/link';
import { Plus } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { ConnectedAccount } from '@/lib/types';
import { PROVIDERS } from '@/lib/providers-meta';

export function ConnectedAccountsSummary({ accounts }: { accounts: ConnectedAccount[] }) {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <div>
          <CardTitle>Connected platforms</CardTitle>
          <CardDescription>{accounts.length} account{accounts.length === 1 ? '' : 's'} connected</CardDescription>
        </div>
        <Button asChild size="sm" variant="outline">
          <Link href="/connect">
            <Plus className="h-4 w-4" /> Add
          </Link>
        </Button>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {accounts.map((account) => {
          const meta = PROVIDERS[account.provider];
          return (
            <div key={account.id} className="flex items-center gap-3 rounded-xl bg-white/5 p-3">
              <Avatar>
                <AvatarImage src={account.profileImageUrl ?? undefined} alt={account.profileName ?? meta.name} />
                <AvatarFallback style={{ backgroundColor: meta.color }} className="text-white">
                  {meta.name[0]}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{account.profileName ?? meta.name}</p>
                <p className="text-xs text-muted-foreground">{meta.name}</p>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

import { Check } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';
import { ConnectedAccount } from '@/lib/types';
import { PROVIDERS } from '@/lib/providers-meta';

interface PlatformPickerProps {
  accounts: ConnectedAccount[];
  selectedId?: string | null;
  disabledId?: string;
  onSelect: (accountId: string) => void;
}

export function PlatformPicker({ accounts, selectedId, disabledId, onSelect }: PlatformPickerProps) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {accounts.map((account) => {
        const meta = PROVIDERS[account.provider];
        const disabled = account.id === disabledId;
        const selected = account.id === selectedId;
        return (
          <Card
            key={account.id}
            role="button"
            tabIndex={disabled ? -1 : 0}
            aria-disabled={disabled}
            onClick={() => !disabled && onSelect(account.id)}
            onKeyDown={(e) => {
              if (!disabled && (e.key === 'Enter' || e.key === ' ')) onSelect(account.id);
            }}
            className={cn(
              'glass-hover flex cursor-pointer items-center gap-3 p-4 transition-all hover:border-primary/40',
              selected && 'border-primary ring-1 ring-primary',
              disabled && 'pointer-events-none cursor-not-allowed opacity-40',
            )}
          >
            <Avatar>
              <AvatarImage src={account.profileImageUrl ?? undefined} alt={meta.name} />
              <AvatarFallback style={{ backgroundColor: meta.color }} className="text-white">
                {meta.name[0]}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{account.profileName ?? meta.name}</p>
              <p className="text-xs text-muted-foreground">{meta.name}</p>
            </div>
            {selected && <Check className="h-5 w-5 text-primary" />}
          </Card>
        );
      })}
    </div>
  );
}

import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

const STEPS = [
  { key: 'source', label: 'Source' },
  { key: 'playlist', label: 'Playlist' },
  { key: 'destination', label: 'Destination' },
  { key: 'confirm', label: 'Confirm' },
] as const;

export function WizardSteps({ current }: { current: (typeof STEPS)[number]['key'] }) {
  const currentIndex = STEPS.findIndex((s) => s.key === current);

  return (
    <ol className="flex items-center gap-2">
      {STEPS.map((step, index) => {
        const done = index < currentIndex;
        const active = index === currentIndex;
        return (
          <li key={step.key} className="flex items-center gap-2">
            <div
              className={cn(
                'flex h-8 w-8 items-center justify-center rounded-full border text-xs font-medium transition-colors',
                done && 'border-primary bg-primary text-primary-foreground',
                active && 'border-primary text-primary',
                !done && !active && 'border-white/15 text-muted-foreground',
              )}
            >
              {done ? <Check className="h-4 w-4" /> : index + 1}
            </div>
            <span className={cn('text-sm', active ? 'font-medium text-foreground' : 'text-muted-foreground')}>
              {step.label}
            </span>
            {index < STEPS.length - 1 && <div className="mx-2 h-px w-8 bg-white/10" />}
          </li>
        );
      })}
    </ol>
  );
}

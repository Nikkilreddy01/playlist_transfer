import { Music2, XCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';

interface TransferProgressCardProps {
  percent: number;
  transferredSongs: number;
  failedSongs: number;
  totalSongs: number;
  currentSong: { title: string; artist: string } | null;
  etaLabel: string | null;
  onCancel?: () => void;
}

export function TransferProgressCard({
  percent,
  transferredSongs,
  failedSongs,
  totalSongs,
  currentSong,
  etaLabel,
  onCancel,
}: TransferProgressCardProps) {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle>Transferring&hellip;</CardTitle>
        {onCancel && (
          <Button variant="ghost" size="sm" onClick={onCancel}>
            <XCircle className="h-4 w-4" /> Cancel
          </Button>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex items-end justify-between">
          <span className="text-3xl font-bold tabular-nums tracking-tight">
            {transferredSongs + failedSongs} / {totalSongs}
          </span>
          <span className="text-lg font-medium text-muted-foreground tabular-nums">{percent}%</span>
        </div>
        <Progress value={percent} />

        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <div className="flex items-center gap-2 overflow-hidden">
            <Music2 className="h-4 w-4 shrink-0 animate-pulse text-primary" />
            <AnimatePresence mode="wait">
              {currentSong ? (
                <motion.span
                  key={`${currentSong.artist}-${currentSong.title}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="truncate"
                >
                  {currentSong.artist} — {currentSong.title}
                </motion.span>
              ) : (
                <span>Preparing transfer&hellip;</span>
              )}
            </AnimatePresence>
          </div>
          {etaLabel && <span className="shrink-0">{etaLabel}</span>}
        </div>

        {failedSongs > 0 && (
          <p className="text-sm text-destructive">{failedSongs} song{failedSongs === 1 ? '' : 's'} failed so far</p>
        )}
      </CardContent>
    </Card>
  );
}

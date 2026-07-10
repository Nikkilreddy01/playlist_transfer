import { Badge } from '@/components/ui/badge';

export function ConfidenceBadge({ score }: { score: number | null }) {
  if (score === null) return <Badge variant="secondary">No match</Badge>;
  const variant = score >= 90 ? 'success' : score >= 70 ? 'warning' : 'destructive';
  return <Badge variant={variant}>{score}% match</Badge>;
}

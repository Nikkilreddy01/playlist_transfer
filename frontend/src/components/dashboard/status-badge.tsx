import { Badge } from '@/components/ui/badge';
import { TransferStatus } from '@/lib/types';

const STATUS_META: Record<TransferStatus, { label: string; variant: 'default' | 'success' | 'warning' | 'destructive' | 'secondary' }> = {
  PENDING: { label: 'Pending', variant: 'secondary' },
  MATCHING: { label: 'Matching', variant: 'default' },
  TRANSFERRING: { label: 'Transferring', variant: 'default' },
  COMPLETED: { label: 'Completed', variant: 'success' },
  COMPLETED_WITH_ERRORS: { label: 'Completed with errors', variant: 'warning' },
  FAILED: { label: 'Failed', variant: 'destructive' },
  CANCELLED: { label: 'Cancelled', variant: 'secondary' },
};

export function StatusBadge({ status }: { status: TransferStatus }) {
  const meta = STATUS_META[status];
  return <Badge variant={meta.variant}>{meta.label}</Badge>;
}

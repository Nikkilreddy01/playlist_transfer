export const TRANSFER_QUEUE = 'transfer-processing';
export const SYNC_QUEUE = 'sync-check';

export interface TransferJobData {
  transferId: string;
}

export interface SyncJobData {
  transferId: string;
}

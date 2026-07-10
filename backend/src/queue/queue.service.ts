import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue } from 'bullmq';
import { parseRedisConnection } from './redis-connection';
import { SYNC_QUEUE, SyncJobData, TRANSFER_QUEUE, TransferJobData } from './queue.constants';

@Injectable()
export class QueueService implements OnModuleInit, OnModuleDestroy {
  private transferQueue!: Queue<TransferJobData>;
  private syncQueue!: Queue<SyncJobData>;

  constructor(private readonly configService: ConfigService) {}

  onModuleInit() {
    const connection = parseRedisConnection(this.configService.get<string>('redisUrl')!);
    this.transferQueue = new Queue<TransferJobData>(TRANSFER_QUEUE, { connection });
    this.syncQueue = new Queue<SyncJobData>(SYNC_QUEUE, { connection });
  }

  async onModuleDestroy() {
    await this.transferQueue?.close();
    await this.syncQueue?.close();
  }

  enqueueTransfer(transferId: string) {
    return this.transferQueue.add(
      'process',
      { transferId },
      {
        attempts: 1,
        removeOnComplete: { count: 200 },
        removeOnFail: { count: 200 },
      },
    );
  }

  async scheduleSync(transferId: string, intervalMinutes: number) {
    // A stable jobId ensures re-scheduling replaces the previous repeat config instead of stacking duplicates.
    await this.syncQueue.upsertJobScheduler(
      `sync:${transferId}`,
      { every: intervalMinutes * 60 * 1000 },
      { data: { transferId } },
    );
  }

  async unscheduleSync(transferId: string) {
    await this.syncQueue.removeJobScheduler(`sync:${transferId}`);
  }
}

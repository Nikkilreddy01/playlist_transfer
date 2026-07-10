import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Job, Worker } from 'bullmq';
import { TransferItemStatus } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { ProviderRegistry } from '../../providers/provider-registry.service';
import { ConnectedAccountsService } from '../../connected-accounts/connected-accounts.service';
import { MatchingService } from '../../matching/matching.service';
import { parseRedisConnection } from '../redis-connection';
import { retryWithBackoff } from '../retry.util';
import { SYNC_QUEUE, SyncJobData } from '../queue.constants';

export interface SyncResultEvent {
  transferId: string;
  added: number;
  removed: number;
  skippedRemovals: boolean;
}

@Injectable()
export class SyncCheckProcessor implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SyncCheckProcessor.name);
  private worker!: Worker<SyncJobData>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly providerRegistry: ProviderRegistry,
    private readonly connectedAccountsService: ConnectedAccountsService,
    private readonly matchingService: MatchingService,
    private readonly eventEmitter: EventEmitter2,
    private readonly configService: ConfigService,
  ) {}

  onModuleInit() {
    const connection = parseRedisConnection(this.configService.get<string>('redisUrl')!);
    this.worker = new Worker<SyncJobData>(SYNC_QUEUE, (job) => this.process(job), {
      connection,
      concurrency: 2,
    });
    this.worker.on('failed', (job, err) => {
      this.logger.error(`Sync job ${job?.id} failed: ${err.message}`);
    });
  }

  async onModuleDestroy() {
    await this.worker?.close();
  }

  private async process(job: Job<SyncJobData>) {
    const { transferId } = job.data;
    const transfer = await this.prisma.transfer.findUnique({
      where: { id: transferId },
      include: {
        items: true,
        sourceAccount: true,
        destinationAccount: true,
        syncConfig: true,
      },
    });

    if (!transfer || !transfer.syncConfig?.active || !transfer.destinationPlaylistId) {
      return;
    }

    const sourceTokens = await this.connectedAccountsService.getValidTokens(transfer.sourceAccount);
    const destTokens = await this.connectedAccountsService.getValidTokens(
      transfer.destinationAccount,
    );
    const sourceAdapter = this.providerRegistry.get(transfer.sourceAccount.provider);
    const destAdapter = this.providerRegistry.get(transfer.destinationAccount.provider);

    const currentSourceTracks = await retryWithBackoff(() =>
      sourceAdapter.fetchPlaylistTracks(sourceTokens, transfer.sourcePlaylistId),
    );
    const currentSourceIds = new Set(currentSourceTracks.map((t) => t.providerTrackId));
    const knownSourceIds = new Set(
      transfer.items.map((i) => (i.sourceTrack as any).providerTrackId),
    );

    const newTracks = currentSourceTracks.filter((t) => !knownSourceIds.has(t.providerTrackId));
    const removedItems = transfer.items.filter(
      (i) =>
        !currentSourceIds.has((i.sourceTrack as any).providerTrackId) &&
        i.status === TransferItemStatus.ADDED,
    );

    let addedCount = 0;
    const newlyMatchedIds: string[] = [];

    for (const track of newTracks) {
      const candidates = await retryWithBackoff(() => destAdapter.searchTrack(destTokens, track));
      const match = this.matchingService.findBestMatch(track, candidates);
      const status =
        match && !this.matchingService.needsReview(match.confidence)
          ? TransferItemStatus.ADDED
          : match
            ? TransferItemStatus.NEEDS_REVIEW
            : TransferItemStatus.FAILED;

      await this.prisma.transferItem.create({
        data: {
          transferId,
          position: transfer.items.length + addedCount,
          sourceTrack: track as any,
          matchedTrack: match ? (match.track as any) : undefined,
          confidenceScore: match?.confidence,
          status,
        },
      });

      if (status === TransferItemStatus.ADDED && match) {
        newlyMatchedIds.push(match.track.providerTrackId);
        addedCount++;
      }
    }

    if (newlyMatchedIds.length > 0) {
      await retryWithBackoff(() =>
        destAdapter.addTracks(
          destTokens,
          transfer.destinationPlaylistId as string,
          newlyMatchedIds,
        ),
      );
    }

    let removedCount = 0;
    let skippedRemovals = false;
    if (destAdapter.removeTracks && removedItems.length > 0) {
      const removeIds = removedItems
        .map((i) => (i.matchedTrack as any)?.providerTrackId)
        .filter((id): id is string => Boolean(id));
      if (removeIds.length > 0) {
        await retryWithBackoff(() =>
          destAdapter.removeTracks!(
            destTokens,
            transfer.destinationPlaylistId as string,
            removeIds,
          ),
        );
        await this.prisma.transferItem.updateMany({
          where: { id: { in: removedItems.map((i) => i.id) } },
          data: { status: TransferItemStatus.SKIPPED },
        });
        removedCount = removeIds.length;
      }
    } else if (removedItems.length > 0) {
      skippedRemovals = true;
      this.logger.warn(
        `${transfer.destinationAccount.provider} does not support track removal; ${removedItems.length} removed source track(s) were left in place.`,
      );
    }

    await this.prisma.syncConfig.update({
      where: { transferId },
      data: { lastSyncAt: new Date() },
    });

    this.eventEmitter.emit('sync.updated', {
      transferId,
      added: addedCount,
      removed: removedCount,
      skippedRemovals,
    } satisfies SyncResultEvent);
  }
}

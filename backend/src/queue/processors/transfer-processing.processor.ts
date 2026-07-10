import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Job, Worker } from 'bullmq';
import { TransferItemStatus, TransferStatus } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { ProviderRegistry } from '../../providers/provider-registry.service';
import { ConnectedAccountsService } from '../../connected-accounts/connected-accounts.service';
import { MatchingService } from '../../matching/matching.service';
import { ProviderTrack, TrackQuery } from '../../providers/interfaces/provider-types';
import { parseRedisConnection } from '../redis-connection';
import { retryWithBackoff } from '../retry.util';
import { TRANSFER_QUEUE, TransferJobData } from '../queue.constants';

export interface TransferProgressEvent {
  transferId: string;
  status: TransferStatus;
  totalSongs: number;
  transferredSongs: number;
  failedSongs: number;
  percent: number;
  currentSong: { title: string; artist: string } | null;
}

@Injectable()
export class TransferProcessingProcessor implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TransferProcessingProcessor.name);
  private worker!: Worker<TransferJobData>;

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
    this.worker = new Worker<TransferJobData>(TRANSFER_QUEUE, (job) => this.process(job), {
      connection,
      concurrency: 3,
    });
    this.worker.on('failed', (job, err) => {
      this.logger.error(`Transfer job ${job?.id} failed: ${err.message}`);
    });
  }

  async onModuleDestroy() {
    await this.worker?.close();
  }

  private async process(job: Job<TransferJobData>) {
    const { transferId } = job.data;
    const transfer = await this.prisma.transfer.findUniqueOrThrow({
      where: { id: transferId },
      include: {
        items: { orderBy: { position: 'asc' } },
        sourceAccount: true,
        destinationAccount: true,
      },
    });

    await this.prisma.transfer.update({
      where: { id: transferId },
      data: { status: TransferStatus.MATCHING, startedAt: new Date() },
    });

    const destTokens = await this.connectedAccountsService.getValidTokens(
      transfer.destinationAccount,
    );
    const destAdapter = this.providerRegistry.get(transfer.destinationAccount.provider);

    let destinationPlaylistId = transfer.destinationPlaylistId;
    if (!destinationPlaylistId) {
      destinationPlaylistId = await retryWithBackoff(() =>
        destAdapter.createPlaylist(destTokens, {
          name: transfer.sourcePlaylistName,
          description: `Transferred from ${transfer.sourceAccount.provider} via Playlist Transfer`,
        }),
      );
      await this.prisma.transfer.update({
        where: { id: transferId },
        data: { destinationPlaylistId },
      });
    }

    await this.prisma.transfer.update({
      where: { id: transferId },
      data: { status: TransferStatus.TRANSFERRING },
    });

    const matchedTrackIdsInOrder: string[] = [];
    let transferredSongs = 0;
    let failedSongs = 0;

    for (const item of transfer.items) {
      const current = await this.prisma.transfer.findUnique({
        where: { id: transferId },
        select: { status: true },
      });
      if (current?.status === TransferStatus.CANCELLED) {
        this.logger.log(`Transfer ${transferId} was cancelled; stopping.`);
        return;
      }

      const sourceTrack = item.sourceTrack as unknown as TrackQuery & { providerTrackId?: string };

      this.emitProgress({
        transferId,
        status: TransferStatus.TRANSFERRING,
        totalSongs: transfer.items.length,
        transferredSongs,
        failedSongs,
        percent: Math.round(((transferredSongs + failedSongs) / transfer.items.length) * 100),
        currentSong: { title: sourceTrack.title, artist: sourceTrack.artist },
      });

      try {
        const candidates: ProviderTrack[] = await retryWithBackoff(() =>
          destAdapter.searchTrack(destTokens, sourceTrack),
        );
        const match = this.matchingService.findBestMatch(sourceTrack, candidates);

        if (!match) {
          await this.markItem(item.id, TransferItemStatus.FAILED, null, 0, 'No candidates found');
          failedSongs++;
          continue;
        }

        const needsReview = this.matchingService.needsReview(match.confidence);
        await this.markItem(
          item.id,
          needsReview ? TransferItemStatus.NEEDS_REVIEW : TransferItemStatus.MATCHED,
          match.track,
          match.confidence,
          null,
        );

        if (!needsReview) {
          matchedTrackIdsInOrder.push(match.track.providerTrackId);
          transferredSongs++;
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        await this.markItem(item.id, TransferItemStatus.FAILED, null, 0, message);
        failedSongs++;
      }
    }

    if (matchedTrackIdsInOrder.length > 0) {
      await retryWithBackoff(() =>
        destAdapter.addTracks(destTokens, destinationPlaylistId as string, matchedTrackIdsInOrder),
      );
      await this.prisma.transferItem.updateMany({
        where: { transferId, status: TransferItemStatus.MATCHED },
        data: { status: TransferItemStatus.ADDED },
      });
    }

    const finalStatus =
      failedSongs === 0 ? TransferStatus.COMPLETED : TransferStatus.COMPLETED_WITH_ERRORS;

    await this.prisma.transfer.update({
      where: { id: transferId },
      data: {
        status: finalStatus,
        transferredSongs,
        failedSongs,
        completedAt: new Date(),
      },
    });

    this.emitProgress({
      transferId,
      status: finalStatus,
      totalSongs: transfer.items.length,
      transferredSongs,
      failedSongs,
      percent: 100,
      currentSong: null,
    });

    this.eventEmitter.emit('transfer.completed', { transferId, status: finalStatus });
  }

  private async markItem(
    itemId: string,
    status: TransferItemStatus,
    matchedTrack: ProviderTrack | null,
    confidenceScore: number,
    errorMessage: string | null,
  ) {
    await this.prisma.transferItem.update({
      where: { id: itemId },
      data: {
        status,
        matchedTrack: matchedTrack ? (matchedTrack as any) : undefined,
        confidenceScore,
        errorMessage: errorMessage ?? undefined,
      },
    });
  }

  private emitProgress(event: TransferProgressEvent) {
    this.eventEmitter.emit('transfer.progress', event);
  }
}

import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Transfer, TransferItemStatus, TransferStatus } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import { ConnectedAccountsService } from '../connected-accounts/connected-accounts.service';
import { PlaylistsService } from '../playlists/playlists.service';
import { ProviderRegistry } from '../providers/provider-registry.service';
import { MatchingService } from '../matching/matching.service';
import { QueueService } from '../queue/queue.service';
import { CreateTransferDto } from './dto/create-transfer.dto';
import { ManualMatchDto } from './dto/manual-match.dto';

@Injectable()
export class TransfersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly connectedAccountsService: ConnectedAccountsService,
    private readonly playlistsService: PlaylistsService,
    private readonly providerRegistry: ProviderRegistry,
    private readonly matchingService: MatchingService,
    private readonly queueService: QueueService,
  ) {}

  async create(userId: string, dto: CreateTransferDto): Promise<Transfer> {
    const [sourceAccount, destinationAccount] = await Promise.all([
      this.connectedAccountsService.findById(dto.sourceAccountId),
      this.connectedAccountsService.findById(dto.destinationAccountId),
    ]);
    if (sourceAccount.userId !== userId || destinationAccount.userId !== userId) {
      throw new ForbiddenException();
    }

    const playlist = await this.playlistsService.findById(dto.sourcePlaylistId);
    if (!playlist || playlist.connectedAccountId !== dto.sourceAccountId) {
      throw new NotFoundException('Source playlist not found');
    }

    const tracks = await this.playlistsService.fetchTracks(
      sourceAccount,
      playlist.providerPlaylistId,
    );
    if (tracks.length === 0) {
      throw new BadRequestException('Source playlist has no tracks to transfer');
    }

    const transfer = await this.prisma.transfer.create({
      data: {
        userId,
        sourceAccountId: sourceAccount.id,
        destinationAccountId: destinationAccount.id,
        sourcePlaylistId: playlist.providerPlaylistId,
        sourcePlaylistName: playlist.name,
        totalSongs: tracks.length,
        syncEnabled: Boolean(dto.syncEnabled),
        items: {
          create: tracks.map((track, index) => ({
            position: index,
            sourceTrack: track as any,
            status: TransferItemStatus.PENDING,
          })),
        },
      },
    });

    if (dto.syncEnabled) {
      await this.prisma.syncConfig.create({
        data: { transferId: transfer.id, intervalMinutes: dto.syncIntervalMinutes ?? 60 },
      });
      await this.queueService.scheduleSync(transfer.id, dto.syncIntervalMinutes ?? 60);
    }

    await this.queueService.enqueueTransfer(transfer.id);
    return transfer;
  }

  listForUser(userId: string) {
    return this.prisma.transfer.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: { sourceAccount: true, destinationAccount: true, syncConfig: true },
    });
  }

  async findOwned(userId: string, transferId: string) {
    const transfer = await this.prisma.transfer.findUnique({
      where: { id: transferId },
      include: {
        items: { orderBy: { position: 'asc' } },
        sourceAccount: true,
        destinationAccount: true,
        syncConfig: true,
      },
    });
    if (!transfer) throw new NotFoundException('Transfer not found');
    if (transfer.userId !== userId) throw new ForbiddenException();
    return transfer;
  }

  async cancel(userId: string, transferId: string) {
    const transfer = await this.findOwned(userId, transferId);
    const finishedStatuses: TransferStatus[] = [
      TransferStatus.COMPLETED,
      TransferStatus.COMPLETED_WITH_ERRORS,
      TransferStatus.FAILED,
    ];
    if (finishedStatuses.includes(transfer.status)) {
      throw new BadRequestException('Transfer already finished');
    }
    return this.prisma.transfer.update({
      where: { id: transferId },
      data: { status: TransferStatus.CANCELLED },
    });
  }

  async retryItem(userId: string, transferId: string, itemId: string) {
    const transfer = await this.findOwned(userId, transferId);
    const item = transfer.items.find((i) => i.id === itemId);
    if (!item) throw new NotFoundException('Transfer item not found');

    const destTokens = await this.connectedAccountsService.getValidTokens(
      transfer.destinationAccount,
    );
    const destAdapter = this.providerRegistry.get(transfer.destinationAccount.provider);
    const sourceTrack = item.sourceTrack as any;

    const candidates = await destAdapter.searchTrack(destTokens, sourceTrack);
    const match = this.matchingService.findBestMatch(sourceTrack, candidates);

    if (!match) {
      return this.prisma.transferItem.update({
        where: { id: itemId },
        data: { status: TransferItemStatus.FAILED, errorMessage: 'No candidates found on retry' },
      });
    }

    const needsReview = this.matchingService.needsReview(match.confidence);
    const updated = await this.prisma.transferItem.update({
      where: { id: itemId },
      data: {
        matchedTrack: match.track as any,
        confidenceScore: match.confidence,
        status: needsReview ? TransferItemStatus.NEEDS_REVIEW : TransferItemStatus.MATCHED,
        errorMessage: null,
      },
    });

    if (!needsReview && transfer.destinationPlaylistId) {
      await destAdapter.addTracks(destTokens, transfer.destinationPlaylistId, [
        match.track.providerTrackId,
      ]);
      return this.prisma.transferItem.update({
        where: { id: itemId },
        data: { status: TransferItemStatus.ADDED },
      });
    }

    return updated;
  }

  async skipItem(userId: string, transferId: string, itemId: string) {
    await this.findOwned(userId, transferId);
    return this.prisma.transferItem.update({
      where: { id: itemId },
      data: { status: TransferItemStatus.SKIPPED },
    });
  }

  async searchForItem(userId: string, transferId: string, query: string) {
    const transfer = await this.findOwned(userId, transferId);
    const destTokens = await this.connectedAccountsService.getValidTokens(
      transfer.destinationAccount,
    );
    const destAdapter = this.providerRegistry.get(transfer.destinationAccount.provider);
    const [artist, ...rest] = query.split(' - ');
    return destAdapter.searchTrack(destTokens, {
      title: rest.length ? rest.join(' - ') : query,
      artist: rest.length ? artist : '',
    });
  }

  async manualMatch(userId: string, transferId: string, itemId: string, dto: ManualMatchDto) {
    const transfer = await this.findOwned(userId, transferId);
    const item = transfer.items.find((i) => i.id === itemId);
    if (!item) throw new NotFoundException('Transfer item not found');
    if (!transfer.destinationPlaylistId)
      throw new BadRequestException('Destination playlist not created yet');

    const destTokens = await this.connectedAccountsService.getValidTokens(
      transfer.destinationAccount,
    );
    const destAdapter = this.providerRegistry.get(transfer.destinationAccount.provider);

    await destAdapter.addTracks(destTokens, transfer.destinationPlaylistId, [dto.providerTrackId]);

    return this.prisma.transferItem.update({
      where: { id: itemId },
      data: {
        matchedTrack: { ...dto } as any,
        confidenceScore: 100,
        status: TransferItemStatus.ADDED,
        errorMessage: null,
      },
    });
  }

  async setSync(userId: string, transferId: string, enabled: boolean, intervalMinutes = 60) {
    await this.findOwned(userId, transferId); // throws if the transfer doesn't belong to this user

    if (enabled) {
      await this.prisma.syncConfig.upsert({
        where: { transferId },
        create: { transferId, intervalMinutes, active: true },
        update: { intervalMinutes, active: true },
      });
      await this.prisma.transfer.update({ where: { id: transferId }, data: { syncEnabled: true } });
      await this.queueService.scheduleSync(transferId, intervalMinutes);
    } else {
      await this.prisma.syncConfig.updateMany({ where: { transferId }, data: { active: false } });
      await this.prisma.transfer.update({
        where: { id: transferId },
        data: { syncEnabled: false },
      });
      await this.queueService.unscheduleSync(transferId);
    }

    return this.findOwned(userId, transferId);
  }
}

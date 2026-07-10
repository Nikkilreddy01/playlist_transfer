import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';

export type ReportFormat = 'csv' | 'json';

@Injectable()
export class HistoryService {
  constructor(private readonly prisma: PrismaService) {}

  list(userId: string) {
    return this.prisma.transfer.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: { sourceAccount: true, destinationAccount: true, syncConfig: true },
    });
  }

  private async ownedTransferWithItems(userId: string, transferId: string) {
    const transfer = await this.prisma.transfer.findUnique({
      where: { id: transferId },
      include: {
        items: { orderBy: { position: 'asc' } },
        sourceAccount: true,
        destinationAccount: true,
      },
    });
    if (!transfer) throw new NotFoundException('Transfer not found');
    if (transfer.userId !== userId) throw new ForbiddenException();
    return transfer;
  }

  async buildReport(
    userId: string,
    transferId: string,
    format: ReportFormat,
  ): Promise<{ filename: string; contentType: string; body: string }> {
    const transfer = await this.ownedTransferWithItems(userId, transferId);

    const rows = transfer.items.map((item) => {
      const source = item.sourceTrack as any;
      const matched = item.matchedTrack as any;
      return {
        position: item.position + 1,
        sourceTitle: source?.title ?? '',
        sourceArtist: source?.artist ?? '',
        matchedTitle: matched?.title ?? '',
        matchedArtist: matched?.artist ?? '',
        confidence: item.confidenceScore ?? '',
        status: item.status,
        error: item.errorMessage ?? '',
      };
    });

    const baseName = `transfer-${transfer.id}`;

    if (format === 'json') {
      const body = JSON.stringify(
        {
          transfer: {
            id: transfer.id,
            source: transfer.sourceAccount.provider,
            destination: transfer.destinationAccount.provider,
            playlistName: transfer.sourcePlaylistName,
            status: transfer.status,
            totalSongs: transfer.totalSongs,
            transferredSongs: transfer.transferredSongs,
            failedSongs: transfer.failedSongs,
            startedAt: transfer.startedAt,
            completedAt: transfer.completedAt,
          },
          items: rows,
        },
        null,
        2,
      );
      return { filename: `${baseName}.json`, contentType: 'application/json', body };
    }

    const header = [
      'position',
      'sourceTitle',
      'sourceArtist',
      'matchedTitle',
      'matchedArtist',
      'confidence',
      'status',
      'error',
    ];
    const csvLines = [
      header.join(','),
      ...rows.map((row) =>
        header.map((key) => csvEscape(String((row as any)[key] ?? ''))).join(','),
      ),
    ];
    return { filename: `${baseName}.csv`, contentType: 'text/csv', body: csvLines.join('\n') };
  }
}

function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

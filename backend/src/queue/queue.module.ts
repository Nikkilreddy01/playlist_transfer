import { Module } from '@nestjs/common';
import { ProvidersModule } from '../providers/providers.module';
import { ConnectedAccountsModule } from '../connected-accounts/connected-accounts.module';
import { MatchingModule } from '../matching/matching.module';
import { QueueService } from './queue.service';
import { TransferProcessingProcessor } from './processors/transfer-processing.processor';
import { SyncCheckProcessor } from './processors/sync-check.processor';

@Module({
  imports: [ProvidersModule, ConnectedAccountsModule, MatchingModule],
  providers: [QueueService, TransferProcessingProcessor, SyncCheckProcessor],
  exports: [QueueService],
})
export class QueueModule {}

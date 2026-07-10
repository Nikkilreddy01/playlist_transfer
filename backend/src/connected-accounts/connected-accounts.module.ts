import { Module } from '@nestjs/common';
import { ProvidersModule } from '../providers/providers.module';
import { ConnectedAccountsService } from './connected-accounts.service';
import { ConnectedAccountsController } from './connected-accounts.controller';

@Module({
  imports: [ProvidersModule],
  controllers: [ConnectedAccountsController],
  providers: [ConnectedAccountsService],
  exports: [ConnectedAccountsService],
})
export class ConnectedAccountsModule {}

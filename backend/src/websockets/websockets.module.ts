import { Module } from '@nestjs/common';
import { TransfersGateway } from './transfers.gateway';

@Module({
  providers: [TransfersGateway],
})
export class WebsocketsModule {}

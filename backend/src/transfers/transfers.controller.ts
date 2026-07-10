import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { SessionAuthGuard } from '../session/guards/session-auth.guard';
import { CurrentUser } from '../session/decorators/current-user.decorator';
import { SessionPayload } from '../session/types';
import { TransfersService } from './transfers.service';
import { CreateTransferDto } from './dto/create-transfer.dto';
import { ManualMatchDto } from './dto/manual-match.dto';

@Controller('transfers')
@UseGuards(SessionAuthGuard)
export class TransfersController {
  constructor(private readonly transfersService: TransfersService) {}

  @Post()
  create(@CurrentUser() user: SessionPayload, @Body() dto: CreateTransferDto) {
    return this.transfersService.create(user.userId, dto);
  }

  @Get()
  list(@CurrentUser() user: SessionPayload) {
    return this.transfersService.listForUser(user.userId);
  }

  @Get(':id')
  get(@CurrentUser() user: SessionPayload, @Param('id') id: string) {
    return this.transfersService.findOwned(user.userId, id);
  }

  @Post(':id/cancel')
  cancel(@CurrentUser() user: SessionPayload, @Param('id') id: string) {
    return this.transfersService.cancel(user.userId, id);
  }

  @Post(':id/items/:itemId/retry')
  retryItem(
    @CurrentUser() user: SessionPayload,
    @Param('id') id: string,
    @Param('itemId') itemId: string,
  ) {
    return this.transfersService.retryItem(user.userId, id, itemId);
  }

  @Post(':id/items/:itemId/skip')
  skipItem(
    @CurrentUser() user: SessionPayload,
    @Param('id') id: string,
    @Param('itemId') itemId: string,
  ) {
    return this.transfersService.skipItem(user.userId, id, itemId);
  }

  @Get(':id/search')
  search(@CurrentUser() user: SessionPayload, @Param('id') id: string, @Query('q') q: string) {
    return this.transfersService.searchForItem(user.userId, id, q ?? '');
  }

  @Post(':id/items/:itemId/manual-match')
  manualMatch(
    @CurrentUser() user: SessionPayload,
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @Body() dto: ManualMatchDto,
  ) {
    return this.transfersService.manualMatch(user.userId, id, itemId, dto);
  }

  @Post(':id/sync')
  setSync(
    @CurrentUser() user: SessionPayload,
    @Param('id') id: string,
    @Body() body: { enabled: boolean; intervalMinutes?: number },
  ) {
    return this.transfersService.setSync(user.userId, id, body.enabled, body.intervalMinutes);
  }
}

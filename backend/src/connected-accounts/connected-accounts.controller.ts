import { Controller, Delete, ForbiddenException, Get, Param, UseGuards } from '@nestjs/common';
import { SessionAuthGuard } from '../session/guards/session-auth.guard';
import { CurrentUser } from '../session/decorators/current-user.decorator';
import { SessionPayload } from '../session/types';
import { ConnectedAccountsService } from './connected-accounts.service';
import { ConnectedAccountResponseDto } from './dto/connected-account-response.dto';

@Controller('connected-accounts')
@UseGuards(SessionAuthGuard)
export class ConnectedAccountsController {
  constructor(private readonly connectedAccountsService: ConnectedAccountsService) {}

  @Get()
  async list(@CurrentUser() user: SessionPayload): Promise<ConnectedAccountResponseDto[]> {
    const accounts = await this.connectedAccountsService.listForUser(user.userId);
    return accounts.map(ConnectedAccountResponseDto.fromEntity);
  }

  @Delete(':id')
  async remove(
    @CurrentUser() user: SessionPayload,
    @Param('id') id: string,
  ): Promise<{ success: true }> {
    const account = await this.connectedAccountsService.findById(id);
    if (account.userId !== user.userId) {
      throw new ForbiddenException();
    }
    await this.connectedAccountsService.remove(id);
    return { success: true };
  }
}

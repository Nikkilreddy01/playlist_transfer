import { Controller, Get, UseGuards } from '@nestjs/common';
import { SessionAuthGuard } from '../session/guards/session-auth.guard';
import { CurrentUser } from '../session/decorators/current-user.decorator';
import { SessionPayload } from '../session/types';
import { DashboardService } from './dashboard.service';

@Controller('dashboard')
@UseGuards(SessionAuthGuard)
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get()
  getStats(@CurrentUser() user: SessionPayload) {
    return this.dashboardService.getStats(user.userId);
  }
}

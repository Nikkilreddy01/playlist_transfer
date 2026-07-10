import { Controller, Get, Param, Query, Res, UseGuards } from '@nestjs/common';
import { Response } from 'express';
import { SessionAuthGuard } from '../session/guards/session-auth.guard';
import { CurrentUser } from '../session/decorators/current-user.decorator';
import { SessionPayload } from '../session/types';
import { HistoryService, ReportFormat } from './history.service';

@Controller('history')
@UseGuards(SessionAuthGuard)
export class HistoryController {
  constructor(private readonly historyService: HistoryService) {}

  @Get()
  list(@CurrentUser() user: SessionPayload) {
    return this.historyService.list(user.userId);
  }

  @Get(':id/export')
  async export(
    @CurrentUser() user: SessionPayload,
    @Param('id') id: string,
    @Query('format') format: ReportFormat = 'csv',
    @Res() res: Response,
  ) {
    const { filename, contentType, body } = await this.historyService.buildReport(
      user.userId,
      id,
      format,
    );
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(body);
  }
}

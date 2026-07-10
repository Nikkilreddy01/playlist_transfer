import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { SessionService, SESSION_COOKIE_NAME } from '../session.service';
import { RequestWithUser } from '../types';

@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(private readonly sessionService: SessionService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const token = request.cookies?.[SESSION_COOKIE_NAME];

    if (!token) {
      throw new UnauthorizedException('Not authenticated');
    }

    try {
      request.user = this.sessionService.verify(token);
      return true;
    } catch {
      throw new UnauthorizedException('Session expired or invalid');
    }
  }
}

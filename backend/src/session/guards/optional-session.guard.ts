import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { SessionService, SESSION_COOKIE_NAME } from '../session.service';
import { RequestWithUser } from '../types';

/**
 * Attaches `request.user` when a valid session cookie is present, but never
 * blocks the request. Used by endpoints (like connecting an additional
 * provider) that behave differently for logged-in vs. anonymous callers
 * without requiring authentication outright.
 */
@Injectable()
export class OptionalSessionGuard implements CanActivate {
  constructor(private readonly sessionService: SessionService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const token = request.cookies?.[SESSION_COOKIE_NAME];

    if (token) {
      try {
        request.user = this.sessionService.verify(token);
      } catch {
        // Ignore invalid/expired cookies — treat as anonymous.
      }
    }

    return true;
  }
}

import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { SessionService } from './session.service';
import { OAuthStateService } from './oauth-state.service';
import { SessionAuthGuard } from './guards/session-auth.guard';
import { OptionalSessionGuard } from './guards/optional-session.guard';

@Global()
@Module({
  imports: [JwtModule.register({})],
  providers: [SessionService, OAuthStateService, SessionAuthGuard, OptionalSessionGuard],
  exports: [SessionService, OAuthStateService, SessionAuthGuard, OptionalSessionGuard],
})
export class SessionModule {}

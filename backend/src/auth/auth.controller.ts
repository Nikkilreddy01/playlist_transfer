import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Response } from 'express';
import { Provider } from '@prisma/client';
import { ProviderRegistry } from '../providers/provider-registry.service';
import { AppleDeveloperTokenService } from '../providers/apple-music/apple-developer-token.service';
import { slugToProvider } from '../providers/provider-slug';
import { SessionService } from '../session/session.service';
import {
  OAuthStateService,
  OAUTH_PKCE_COOKIE_NAME,
  OAUTH_STATE_COOKIE_NAME,
} from '../session/oauth-state.service';
import { SessionAuthGuard } from '../session/guards/session-auth.guard';
import { OptionalSessionGuard } from '../session/guards/optional-session.guard';
import { CurrentUser } from '../session/decorators/current-user.decorator';
import { RequestWithUser, SessionPayload } from '../session/types';
import { UsersService } from '../users/users.service';
import { ConnectedAccountsService } from '../connected-accounts/connected-accounts.service';
import { ConnectedAccountResponseDto } from '../connected-accounts/dto/connected-account-response.dto';
import { AuthService } from './auth.service';
import { AppleConnectDto } from './dto/apple-connect.dto';

const REDIRECT_ONLY_PROVIDERS: Provider[] = [Provider.SPOTIFY, Provider.YOUTUBE_MUSIC];

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly usersService: UsersService,
    private readonly connectedAccountsService: ConnectedAccountsService,
    private readonly providerRegistry: ProviderRegistry,
    private readonly appleDeveloperTokenService: AppleDeveloperTokenService,
    private readonly sessionService: SessionService,
    private readonly oauthStateService: OAuthStateService,
    private readonly configService: ConfigService,
  ) {}

  @Get('apple-music/developer-token')
  getAppleDeveloperToken(): { token: string } {
    return { token: this.appleDeveloperTokenService.getToken() };
  }

  @Get(':provider/connect')
  @UseGuards(OptionalSessionGuard)
  connect(
    @Param('provider') providerSlug: string,
    @Req() req: RequestWithUser,
    @Res() res: Response,
  ) {
    const provider = slugToProvider(providerSlug);
    if (!REDIRECT_ONLY_PROVIDERS.includes(provider)) {
      throw new BadRequestException(
        `${providerSlug} does not use a redirect OAuth flow. See the /auth/apple-music/* endpoints instead.`,
      );
    }

    const adapter = this.providerRegistry.get(provider);
    if (!adapter.getAuthUrl) {
      throw new BadRequestException(`${providerSlug} adapter does not support redirect auth`);
    }

    const state = this.oauthStateService.issue(res, {
      provider: providerSlug,
      existingUserId: req.user?.userId,
    });
    const { url, pkceVerifier } = adapter.getAuthUrl(state);
    if (pkceVerifier) {
      this.oauthStateService.setPkceCookie(res, pkceVerifier);
    }

    return res.redirect(url);
  }

  @Get(':provider/callback')
  async callback(
    @Param('provider') providerSlug: string,
    @Query('code') code: string,
    @Query('state') state: string,
    @Query('error') providerError: string | undefined,
    @Req() req: RequestWithUser,
    @Res() res: Response,
  ) {
    const frontendUrl = this.configService.get<string>('frontendUrl');

    if (providerError) {
      this.oauthStateService.clearCookies(res);
      return res.redirect(`${frontendUrl}/connect?error=${encodeURIComponent(providerError)}`);
    }

    const provider = slugToProvider(providerSlug);
    const cookieState = req.cookies?.[OAUTH_STATE_COOKIE_NAME];
    const pkceVerifier = req.cookies?.[OAUTH_PKCE_COOKIE_NAME];

    let statePayload;
    try {
      statePayload = this.oauthStateService.verify(cookieState, state);
    } catch {
      this.oauthStateService.clearCookies(res);
      return res.redirect(`${frontendUrl}/connect?error=invalid_state`);
    }
    this.oauthStateService.clearCookies(res);

    const adapter = this.providerRegistry.get(provider);
    if (!adapter.exchangeCode) {
      return res.redirect(`${frontendUrl}/connect?error=unsupported_provider`);
    }

    try {
      const tokens = await adapter.exchangeCode(code, pkceVerifier);
      const profile = await adapter.getProfile(tokens);
      const { userId } = await this.authService.connectOrLinkAccount(
        provider,
        profile,
        tokens,
        statePayload.existingUserId,
      );
      this.sessionService.setCookie(res, { userId });
      return res.redirect(`${frontendUrl}/dashboard?connected=${providerSlug}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'unknown_error';
      return res.redirect(`${frontendUrl}/connect?error=${encodeURIComponent(message)}`);
    }
  }

  @Post('apple-music/connect')
  @UseGuards(OptionalSessionGuard)
  async connectAppleMusic(
    @Body() dto: AppleConnectDto,
    @Req() req: RequestWithUser,
    @Res() res: Response,
  ) {
    const adapter = this.providerRegistry.get(Provider.APPLE_MUSIC);
    const tokens = { accessToken: dto.musicUserToken };
    const profile = await adapter.getProfile(tokens);
    const { userId } = await this.authService.connectOrLinkAccount(
      Provider.APPLE_MUSIC,
      profile,
      tokens,
      req.user?.userId,
    );
    this.sessionService.setCookie(res, { userId });
    return res.json({ success: true });
  }

  @Get('me')
  @UseGuards(SessionAuthGuard)
  async me(@CurrentUser() user: SessionPayload) {
    const fullUser = await this.usersService.findById(user.userId);
    const accounts = await this.connectedAccountsService.listForUser(user.userId);
    return {
      user: {
        id: fullUser.id,
        email: fullUser.email,
        name: fullUser.name,
        avatarUrl: fullUser.avatarUrl,
      },
      connectedAccounts: accounts.map(ConnectedAccountResponseDto.fromEntity),
    };
  }

  @Post('logout')
  logout(@Res() res: Response) {
    this.sessionService.clearCookie(res);
    return res.json({ success: true });
  }
}

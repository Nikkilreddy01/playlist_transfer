import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Response } from 'express';
import { randomUUID } from 'crypto';
import { OAuthStatePayload } from './types';

export const OAUTH_STATE_COOKIE_NAME = 'pt_oauth_state';
export const OAUTH_PKCE_COOKIE_NAME = 'pt_oauth_pkce';
const STATE_TTL = '10m';

/**
 * Signs/verifies the OAuth `state` parameter so callbacks can't be forged
 * (CSRF) and so we can carry the PKCE verifier + "linking an existing user"
 * intent through the redirect round-trip without server-side session storage.
 */
@Injectable()
export class OAuthStateService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  private get secret() {
    return this.configService.get<string>('oauthStateSecret')!;
  }

  private get isProd() {
    return this.configService.get<string>('nodeEnv') === 'production';
  }

  issue(res: Response, params: { provider: string; existingUserId?: string }): string {
    const payload: OAuthStatePayload = {
      nonce: randomUUID(),
      provider: params.provider,
      existingUserId: params.existingUserId,
    };
    const state = this.jwtService.sign(payload, { secret: this.secret, expiresIn: STATE_TTL });

    res.cookie(OAUTH_STATE_COOKIE_NAME, state, {
      httpOnly: true,
      secure: this.isProd,
      sameSite: 'lax',
      maxAge: 10 * 60 * 1000,
      path: '/',
    });

    return state;
  }

  setPkceCookie(res: Response, pkceVerifier: string) {
    res.cookie(OAUTH_PKCE_COOKIE_NAME, pkceVerifier, {
      httpOnly: true,
      secure: this.isProd,
      sameSite: 'lax',
      maxAge: 10 * 60 * 1000,
      path: '/',
    });
  }

  /** Verifies the signed state cookie matches the state returned by the provider. */
  verify(cookieState: string | undefined, queryState: string | undefined): OAuthStatePayload {
    if (!cookieState || !queryState || cookieState !== queryState) {
      throw new Error('OAuth state mismatch — possible CSRF attempt or expired session.');
    }
    return this.jwtService.verify<OAuthStatePayload>(cookieState, { secret: this.secret });
  }

  clearCookies(res: Response) {
    res.clearCookie(OAUTH_STATE_COOKIE_NAME, { path: '/' });
    res.clearCookie(OAUTH_PKCE_COOKIE_NAME, { path: '/' });
  }
}

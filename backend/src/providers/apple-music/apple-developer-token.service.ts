import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import jwt from 'jsonwebtoken';

const TOKEN_TTL_SECONDS = 60 * 60 * 12; // 12h; Apple allows up to 6 months.

/**
 * Signs the MusicKit "developer token" (an ES256 JWT) that authenticates this
 * app to the Apple Music API. It is not user-specific — MusicKit JS on the
 * frontend uses it plus the user's Music User Token to authorize library
 * calls. Requires APPLE_TEAM_ID / APPLE_KEY_ID / APPLE_PRIVATE_KEY (a .p8
 * key downloaded from developer.apple.com) to be configured.
 */
@Injectable()
export class AppleDeveloperTokenService {
  private cached?: { token: string; expiresAt: number };

  constructor(private readonly configService: ConfigService) {}

  getToken(): string {
    const now = Math.floor(Date.now() / 1000);
    if (this.cached && this.cached.expiresAt - 60 > now) {
      return this.cached.token;
    }

    const teamId = this.configService.get<string>('apple.teamId');
    const keyId = this.configService.get<string>('apple.keyId');
    const privateKey = this.configService.get<string>('apple.privateKey');

    if (!teamId || !keyId || !privateKey) {
      throw new Error(
        'Apple Music is not configured. Set APPLE_TEAM_ID, APPLE_KEY_ID, and APPLE_PRIVATE_KEY.',
      );
    }

    const token = jwt.sign({}, privateKey, {
      algorithm: 'ES256',
      issuer: teamId,
      keyid: keyId,
      expiresIn: TOKEN_TTL_SECONDS,
    });

    this.cached = { token, expiresAt: now + TOKEN_TTL_SECONDS };
    return token;
  }
}

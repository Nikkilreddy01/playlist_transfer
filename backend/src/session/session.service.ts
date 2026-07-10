import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Response } from 'express';
import { SessionPayload } from './types';

export const SESSION_COOKIE_NAME = 'pt_session';
const SESSION_TTL = '30d';

@Injectable()
export class SessionService {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  private get secret() {
    return this.configService.get<string>('sessionJwtSecret')!;
  }

  sign(payload: SessionPayload): string {
    return this.jwtService.sign(payload, { secret: this.secret, expiresIn: SESSION_TTL });
  }

  verify(token: string): SessionPayload {
    return this.jwtService.verify<SessionPayload>(token, { secret: this.secret });
  }

  setCookie(res: Response, payload: SessionPayload) {
    res.cookie(SESSION_COOKIE_NAME, this.sign(payload), {
      httpOnly: true,
      secure: this.configService.get<string>('nodeEnv') === 'production',
      sameSite: 'lax',
      maxAge: 30 * 24 * 60 * 60 * 1000,
      path: '/',
    });
  }

  clearCookie(res: Response) {
    res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
  }
}

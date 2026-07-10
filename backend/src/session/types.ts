import { Request } from 'express';

export interface SessionPayload {
  userId: string;
}

export interface RequestWithUser extends Request {
  user?: SessionPayload;
}

export interface OAuthStatePayload {
  nonce: string;
  provider: string;
  /** Set when the user already has a session and is linking an additional provider. */
  existingUserId?: string;
}

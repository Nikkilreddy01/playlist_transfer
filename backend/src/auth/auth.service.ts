import { Injectable } from '@nestjs/common';
import { Provider } from '@prisma/client';
import { UsersService } from '../users/users.service';
import { ConnectedAccountsService } from '../connected-accounts/connected-accounts.service';
import { ProviderProfile, ProviderTokens } from '../providers/interfaces/provider-types';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly connectedAccountsService: ConnectedAccountsService,
  ) {}

  /**
   * Links a provider connection to an app-level User: reuses the existing
   * owner if this provider account was seen before, attaches to the caller's
   * current session if they're linking an additional platform, or creates a
   * brand-new User otherwise (using the profile's email if the provider
   * supplies one, and a stable placeholder if it doesn't — e.g. Apple Music).
   */
  async connectOrLinkAccount(
    provider: Provider,
    profile: ProviderProfile,
    tokens: ProviderTokens,
    existingUserId?: string,
  ): Promise<{ userId: string }> {
    const existingAccount = await this.connectedAccountsService.findByProviderAccountId(
      provider,
      profile.providerAccountId,
    );

    const userId =
      existingAccount?.userId ?? existingUserId ?? (await this.createUserForProfile(profile)).id;

    await this.connectedAccountsService.upsert(userId, provider, profile, tokens);
    return { userId };
  }

  private async createUserForProfile(profile: ProviderProfile) {
    const email = profile.email ?? `${profile.providerAccountId}@users.playlist-transfer.local`;
    const existing = await this.usersService.findByEmail(email);
    if (existing) return existing;

    return this.usersService.create({
      email,
      name: profile.displayName,
      avatarUrl: profile.imageUrl,
    });
  }
}

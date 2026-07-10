import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConnectedAccount, Provider } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import { CryptoService } from '../common/crypto/crypto.service';
import { ProviderRegistry } from '../providers/provider-registry.service';
import { ProviderProfile, ProviderTokens } from '../providers/interfaces/provider-types';

@Injectable()
export class ConnectedAccountsService {
  private readonly logger = new Logger(ConnectedAccountsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly providerRegistry: ProviderRegistry,
  ) {}

  listForUser(userId: string): Promise<ConnectedAccount[]> {
    return this.prisma.connectedAccount.findMany({ where: { userId } });
  }

  async findById(id: string): Promise<ConnectedAccount> {
    const account = await this.prisma.connectedAccount.findUnique({ where: { id } });
    if (!account) throw new NotFoundException('Connected account not found');
    return account;
  }

  findByProviderAccountId(
    provider: Provider,
    providerAccountId: string,
  ): Promise<ConnectedAccount | null> {
    return this.prisma.connectedAccount.findFirst({ where: { provider, providerAccountId } });
  }

  async upsert(
    userId: string,
    provider: Provider,
    profile: ProviderProfile,
    tokens: ProviderTokens,
  ): Promise<ConnectedAccount> {
    const encryptedAccess = this.crypto.encrypt(tokens.accessToken);
    const encryptedRefresh = tokens.refreshToken ? this.crypto.encrypt(tokens.refreshToken) : null;

    return this.prisma.connectedAccount.upsert({
      where: {
        userId_provider_providerAccountId: {
          userId,
          provider,
          providerAccountId: profile.providerAccountId,
        },
      },
      create: {
        userId,
        provider,
        providerAccountId: profile.providerAccountId,
        profileName: profile.displayName,
        profileImageUrl: profile.imageUrl,
        accessTokenEnc: encryptedAccess,
        refreshTokenEnc: encryptedRefresh,
        scope: tokens.scope,
        expiresAt: tokens.expiresAt,
      },
      update: {
        profileName: profile.displayName,
        profileImageUrl: profile.imageUrl,
        accessTokenEnc: encryptedAccess,
        refreshTokenEnc: encryptedRefresh ?? undefined,
        scope: tokens.scope,
        expiresAt: tokens.expiresAt,
      },
    });
  }

  async remove(id: string): Promise<void> {
    await this.prisma.connectedAccount.delete({ where: { id } });
  }

  /**
   * Returns valid, decrypted tokens for a connected account, transparently
   * refreshing (and persisting) them if the provider reports an expiry.
   */
  async getValidTokens(account: ConnectedAccount): Promise<ProviderTokens> {
    let tokens: ProviderTokens = {
      accessToken: this.crypto.decrypt(account.accessTokenEnc),
      refreshToken: account.refreshTokenEnc
        ? this.crypto.decrypt(account.refreshTokenEnc)
        : undefined,
      expiresAt: account.expiresAt ?? undefined,
      scope: account.scope ?? undefined,
    };

    const isExpired = account.expiresAt && account.expiresAt.getTime() - 60_000 < Date.now();
    if (isExpired && tokens.refreshToken) {
      const adapter = this.providerRegistry.get(account.provider);
      try {
        tokens = await adapter.refreshToken(tokens);
        await this.prisma.connectedAccount.update({
          where: { id: account.id },
          data: {
            accessTokenEnc: this.crypto.encrypt(tokens.accessToken),
            refreshTokenEnc: tokens.refreshToken
              ? this.crypto.encrypt(tokens.refreshToken)
              : undefined,
            expiresAt: tokens.expiresAt,
          },
        });
      } catch (error) {
        this.logger.warn(`Failed to refresh token for account ${account.id}: ${error}`);
      }
    }

    return tokens;
  }
}

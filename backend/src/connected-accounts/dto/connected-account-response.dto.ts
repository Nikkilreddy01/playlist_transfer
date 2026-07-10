import { ConnectedAccount } from '@prisma/client';

export class ConnectedAccountResponseDto {
  id!: string;
  provider!: string;
  profileName!: string | null;
  profileImageUrl!: string | null;
  createdAt!: Date;

  static fromEntity(account: ConnectedAccount): ConnectedAccountResponseDto {
    return {
      id: account.id,
      provider: account.provider,
      profileName: account.profileName,
      profileImageUrl: account.profileImageUrl,
      createdAt: account.createdAt,
    };
  }
}

import { IsBoolean, IsInt, IsOptional, IsString, Min } from 'class-validator';

export class CreateTransferDto {
  @IsString()
  sourceAccountId!: string;

  @IsString()
  sourcePlaylistId!: string; // local cached Playlist.id, not the provider's raw id

  @IsString()
  destinationAccountId!: string;

  @IsOptional()
  @IsBoolean()
  syncEnabled?: boolean;

  @IsOptional()
  @IsInt()
  @Min(15)
  syncIntervalMinutes?: number;
}

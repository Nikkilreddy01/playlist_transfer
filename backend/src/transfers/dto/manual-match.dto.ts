import { IsNumber, IsOptional, IsString } from 'class-validator';

export class ManualMatchDto {
  @IsString()
  providerTrackId!: string;

  @IsString()
  title!: string;

  @IsString()
  artist!: string;

  @IsOptional()
  @IsString()
  album?: string;

  @IsOptional()
  @IsNumber()
  durationMs?: number;
}

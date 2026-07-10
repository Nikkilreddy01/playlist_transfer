import { IsString, MinLength } from 'class-validator';

export class AppleConnectDto {
  @IsString()
  @MinLength(10)
  musicUserToken!: string;
}

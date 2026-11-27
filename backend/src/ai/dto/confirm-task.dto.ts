import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class ConfirmTaskDto {
  @ApiProperty({ description: 'Token de confirmação devolvido na prévia do chat' })
  @IsString()
  @IsNotEmpty()
  token: string;
}

import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class ClassifyRequestDto {
  @ApiProperty({ example: 'Escreva um e-mail formal sobre a reunião' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(4000)
  message: string;
}

import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateConversationDto {
  @ApiPropertyOptional({ example: 'Organização da semana' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  title?: string;
}

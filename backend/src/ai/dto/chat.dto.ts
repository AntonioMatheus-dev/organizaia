import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class ChatDto {
  @ApiProperty({ example: 'Crie uma tarefa para entregar o relatório até sexta-feira' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(4000)
  message: string;

  @ApiPropertyOptional({ description: 'ID de uma conversa existente para manter o contexto' })
  @IsOptional()
  @IsString()
  conversationId?: string;
}

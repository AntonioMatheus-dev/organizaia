import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class SendMessageDto {
  @ApiProperty({ example: 'Organize minhas atividades pendentes por prioridade' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(4000)
  message: string;
}

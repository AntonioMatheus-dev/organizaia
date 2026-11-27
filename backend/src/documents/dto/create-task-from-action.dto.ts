import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreateTaskFromActionDto {
  @ApiProperty({ example: 'Enviar o relatório até sexta-feira' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  action: string;
}

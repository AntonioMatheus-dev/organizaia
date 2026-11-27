import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ContentType } from '@prisma/client';
import { IsEnum, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export type Tone = 'FORMAL' | 'PROFISSIONAL_OBJETIVO' | 'INFORMATIVO' | 'SIMPLES_DIRETO';

export class GenerateContentDto {
  @ApiProperty({ enum: ContentType })
  @IsEnum(ContentType)
  type: ContentType;

  @ApiProperty({ example: 'Solicitação de informações sobre reunião' })
  @IsString()
  @MaxLength(150)
  subject: string;

  @ApiProperty({ example: 'Pedir confirmação da pauta' })
  @IsString()
  @MaxLength(1000)
  objective: string;

  @ApiPropertyOptional({ example: 'Reunião marcada para sexta-feira às 14h' })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  information?: string;

  @ApiPropertyOptional({ example: 'Equipe de coordenação' })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  recipient?: string;

  @ApiPropertyOptional({ enum: ['FORMAL', 'PROFISSIONAL_OBJETIVO', 'INFORMATIVO', 'SIMPLES_DIRETO'], default: 'PROFISSIONAL_OBJETIVO' })
  @IsOptional()
  @IsIn(['FORMAL', 'PROFISSIONAL_OBJETIVO', 'INFORMATIVO', 'SIMPLES_DIRETO'])
  tone?: Tone;
}

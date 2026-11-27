import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ContentType, DraftStatus } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateGeneratedContentDto {
  @ApiProperty({ example: 'E-mail sobre reunião' })
  @IsString()
  @MaxLength(150)
  title: string;

  @ApiProperty({ enum: ContentType })
  @IsEnum(ContentType)
  type: ContentType;

  @ApiProperty({ example: 'Prezados, ...' })
  @IsString()
  @MaxLength(20000)
  content: string;

  @ApiPropertyOptional({ enum: DraftStatus, default: DraftStatus.RASCUNHO })
  @IsOptional()
  @IsEnum(DraftStatus)
  status?: DraftStatus;
}

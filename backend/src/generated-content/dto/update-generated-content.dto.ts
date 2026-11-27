import { PartialType } from '@nestjs/swagger';
import { CreateGeneratedContentDto } from './create-generated-content.dto';

export class UpdateGeneratedContentDto extends PartialType(CreateGeneratedContentDto) {}

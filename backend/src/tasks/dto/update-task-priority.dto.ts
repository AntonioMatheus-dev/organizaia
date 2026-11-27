import { ApiProperty } from '@nestjs/swagger';
import { Priority } from '@prisma/client';
import { IsEnum } from 'class-validator';

export class UpdateTaskPriorityDto {
  @ApiProperty({ enum: Priority })
  @IsEnum(Priority)
  priority: Priority;
}

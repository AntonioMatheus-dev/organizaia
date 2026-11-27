import { Module } from '@nestjs/common';
import { AiProviderModule } from '../ai/ai-provider.module';
import { TasksModule } from '../tasks/tasks.module';
import { DocumentsController } from './documents.controller';
import { DocumentsService } from './documents.service';

@Module({
  imports: [AiProviderModule, TasksModule],
  controllers: [DocumentsController],
  providers: [DocumentsService],
  exports: [DocumentsService],
})
export class DocumentsModule {}

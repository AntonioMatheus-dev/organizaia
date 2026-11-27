import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule, JwtModuleOptions } from '@nestjs/jwt';
import { ConversationsModule } from '../conversations/conversations.module';
import { GeneratedContentModule } from '../generated-content/generated-content.module';
import { MessagesModule } from '../messages/messages.module';
import { TasksModule } from '../tasks/tasks.module';
import { AiController } from './ai.controller';
import { AiProviderModule } from './ai-provider.module';
import { AiService } from './ai.service';
import { ConversationMessagesController } from './conversation-messages.controller';

@Module({
  imports: [
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService): JwtModuleOptions => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
      }),
    }),
    AiProviderModule,
    ConversationsModule,
    MessagesModule,
    GeneratedContentModule,
    TasksModule,
  ],
  controllers: [AiController, ConversationMessagesController],
  providers: [AiService],
  exports: [AiService],
})
export class AiModule {}

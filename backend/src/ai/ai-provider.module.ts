import { Module } from '@nestjs/common';
import { GeminiProvider } from './gemini.provider';
import { IA_PROVIDER } from './ia-provider.interface';

@Module({
  providers: [{ provide: IA_PROVIDER, useClass: GeminiProvider }],
  exports: [IA_PROVIDER],
})
export class AiProviderModule {}

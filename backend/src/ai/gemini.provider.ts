import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GenerativeModel, GoogleGenerativeAI } from '@google/generative-ai';
import { IAProvider } from './ia-provider.interface';

@Injectable()
export class GeminiProvider implements IAProvider {
  private readonly logger = new Logger(GeminiProvider.name);
  private readonly model: GenerativeModel | null;

  constructor(config: ConfigService) {
    const apiKey = config.get<string>('GEMINI_API_KEY')?.trim();
    if (!apiKey) {
      this.model = null;
      return;
    }

    const client = new GoogleGenerativeAI(apiKey);
    this.model = client.getGenerativeModel({
      model: config.get<string>('GEMINI_MODEL') ?? 'gemini-3.5-flash',
      generationConfig: { temperature: 0.4 },
    });
  }

  async generateText({ system, prompt }: { system: string; prompt: string }): Promise<string> {
    if (!this.model) {
      throw new ServiceUnavailableException(
        'Integração com IA não configurada. Defina GEMINI_API_KEY no ambiente do backend.',
      );
    }

    try {
      const result = await this.model.generateContent(`${system}\n\n--- SOLICITAÇÃO DO USUÁRIO ---\n${prompt}`);
      return result.response.text();
    } catch (error) {
      this.logger.error('Falha ao chamar a API do Gemini', error instanceof Error ? error.stack : String(error));
      throw new ServiceUnavailableException('Não foi possível obter resposta da IA. Tente novamente.');
    }
  }
}

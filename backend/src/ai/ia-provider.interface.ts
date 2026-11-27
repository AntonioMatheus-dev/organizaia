export const IA_PROVIDER = Symbol('IA_PROVIDER');

export interface IAProvider {
  generateText(input: { system: string; prompt: string }): Promise<string>;
}

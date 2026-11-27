import { UnprocessableEntityException } from '@nestjs/common';

export function extractTxt(buffer: Buffer): string {
  const text = buffer.toString('utf8');
  const replacementRatio = (text.match(/\uFFFD/g) ?? []).length / Math.max(text.length, 1);
  if (replacementRatio > 0.3) {
    throw new UnprocessableEntityException(
      'Não foi possível decodificar o arquivo como texto. Verifique se o conteúdo está em UTF-8 legível.',
    );
  }
  return text.trim();
}

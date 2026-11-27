import { UnprocessableEntityException } from '@nestjs/common';
import pdfParse from 'pdf-parse';

export async function extractPdf(buffer: Buffer): Promise<string> {
  try {
    const result = await pdfParse(buffer);
    return (result.text ?? '').trim();
  } catch {
    throw new UnprocessableEntityException(
      'Não foi possível extrair texto do PDF. O arquivo pode estar corrompido ou não possuir texto selecionável.',
    );
  }
}

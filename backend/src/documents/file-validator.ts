import { BadRequestException, PayloadTooLargeException } from '@nestjs/common';
import { extname } from 'path';

const ALLOWED_EXTENSIONS = ['.pdf', '.txt'];
const ALLOWED_MIME_TYPES = ['application/pdf', 'text/plain', 'application/octet-stream'];

export function validateUploadedFile(file: Express.Multer.File | undefined, maxBytes: number): void {
  if (!file) {
    throw new BadRequestException('Nenhum arquivo foi enviado. Use o campo "file".');
  }
  if (file.size > maxBytes) {
    throw new PayloadTooLargeException(
      `Arquivo muito grande. O limite é ${Math.round(maxBytes / 1024 / 1024)} MB.`,
    );
  }

  const extension = extname(file.originalname).toLowerCase();
  if (!ALLOWED_EXTENSIONS.includes(extension)) {
    throw new BadRequestException('Formato não aceito. Envie um arquivo PDF ou TXT.');
  }
  if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    throw new BadRequestException('Tipo MIME não aceito. Envie um arquivo PDF ou TXT.');
  }

  if (extension === '.pdf' && file.buffer.subarray(0, 5).toString('latin1') !== '%PDF-') {
    throw new BadRequestException('O conteúdo do arquivo não é um PDF válido.');
  }
  if (extension === '.txt' && file.buffer.includes(0)) {
    throw new BadRequestException('O arquivo TXT contém bytes binários e não é texto legível.');
  }
}

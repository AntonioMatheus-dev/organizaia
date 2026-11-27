import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import { Transporter } from 'nodemailer';

@Injectable()
export class MailerService {
  private readonly logger = new Logger(MailerService.name);
  private readonly transporter: Transporter | null;

  constructor(private readonly config: ConfigService) {
    const host = config.get<string>('SMTP_HOST')?.trim();
    if (!host) {
      this.transporter = null;
      return;
    }

    const port = Number(config.get<string>('SMTP_PORT') ?? 587);
    const user = config.get<string>('SMTP_USER')?.trim();
    const pass = config.get<string>('SMTP_PASS');

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: config.get<string>('SMTP_SECURE') === 'true' || port === 465,
      auth: user && pass ? { user, pass } : undefined,
      connectionTimeout: 5000,
      greetingTimeout: 5000,
      socketTimeout: 5000,
    });
  }

  isConfigured(): boolean {
    return this.transporter !== null;
  }

  async sendPasswordReset(email: string, token: string): Promise<void> {
    if (!this.transporter) {
      throw new ServiceUnavailableException(
        'Serviço de envio de e-mails não configurado. Defina SMTP_HOST e demais variáveis SMTP.',
      );
    }

    const frontendUrl = this.config.get<string>('FRONTEND_URL') ?? 'http://localhost:5173';
    const link = `${frontendUrl.replace(/\/$/, '')}/redefinir-senha?token=${encodeURIComponent(token)}`;
    const from = this.config.get<string>('MAIL_FROM') ?? 'OrganizaIA <noreply@organizaia.local>';

    try {
      await this.transporter.sendMail({
        from,
        to: email,
        subject: 'Redefinição de senha - OrganizaIA',
        text: `Recebemos um pedido para redefinir sua senha. Acesse o link abaixo para criar uma nova senha:\n\n${link}\n\nEste link expira em 1 hora. Se nao foi voce, ignore esta mensagem.`,
        html: `<p>Recebemos um pedido para redefinir sua senha no OrganizaIA.</p><p><a href="${link}">Criar nova senha</a></p><p>Este link expira em 1 hora. Se nao foi voce, ignore esta mensagem.</p>`,
      });
    } catch (error) {
      this.logger.error(
        `Falha ao enviar e-mail de redefinicao para ${email}`,
        error instanceof Error ? error.stack : String(error),
      );
      throw new ServiceUnavailableException('Nao foi possivel enviar o e-mail de redefinicao de senha');
    }
  }
}

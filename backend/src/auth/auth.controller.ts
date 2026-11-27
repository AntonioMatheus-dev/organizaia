import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import {
  ConflictResponse,
  ServiceUnavailableResponse,
  UnauthorizedResponse,
  ValidationErrorResponse,
} from '../common/swagger/responses';
import { AuthService } from './auth.service';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { AuthenticatedUser } from './interfaces/authenticated-user.interface';

const authExample = {
  success: true,
  data: {
    user: {
      id: '8d9094cc-3f4c-4a17-ada8-8b142b0c8b28',
      name: 'Maria Silva',
      email: 'maria@email.com',
      createdAt: '2026-11-27T12:00:00.000Z',
      updatedAt: '2026-11-27T12:00:00.000Z',
    },
    accessToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
    tokenType: 'Bearer',
    expiresIn: '1d',
  },
  timestamp: '2026-11-27T12:00:00.000Z',
};

@ApiTags('Autenticação')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Cadastra um novo usuário' })
  @ApiResponse({ status: 201, description: 'Usuário cadastrado e token JWT gerado', content: { 'application/json': { example: authExample } } })
  @ApiResponse(ValidationErrorResponse)
  @ApiResponse(ConflictResponse)
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Autentica com e-mail e senha' })
  @ApiResponse({ status: 200, description: 'Login realizado com sucesso', content: { 'application/json': { example: authExample } } })
  @ApiResponse(ValidationErrorResponse)
  @ApiResponse(UnauthorizedResponse)
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @ApiBearerAuth()
  @Get('me')
  @ApiOperation({ summary: 'Retorna os dados do usuário autenticado' })
  @ApiResponse({
    status: 200,
    description: 'Perfil do usuário autenticado',
    content: { 'application/json': { example: { success: true, data: authExample.data.user, timestamp: '2026-11-27T12:00:00.000Z' } } },
  })
  @ApiResponse(UnauthorizedResponse)
  me(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.me(user.id);
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Solicita o envio do link de redefinição de senha' })
  @ApiResponse({
    status: 200,
    description: 'Mensagem genérica enviada independentemente do e-mail existir (evita enumeração de usuários)',
    content: {
      'application/json': {
        example: {
          success: true,
          data: { message: 'Se o e-mail estiver cadastrado, você receberá instruções para redefinir a senha.' },
          timestamp: '2026-11-27T12:00:00.000Z',
        },
      },
    },
  })
  @ApiResponse(ValidationErrorResponse)
  @ApiResponse(ServiceUnavailableResponse)
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Redefine a senha usando o token recebido por e-mail' })
  @ApiResponse({
    status: 200,
    description: 'Senha redefinida e token invalidado',
    content: { 'application/json': { example: { success: true, data: { message: 'Senha redefinida com sucesso' }, timestamp: '2026-11-27T12:00:00.000Z' } } },
  })
  @ApiResponse(ValidationErrorResponse)
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }
}

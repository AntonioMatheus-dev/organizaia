import { ApiResponseOptions } from '@nestjs/swagger';

const errorExample = (statusCode: number, message: string | string[], error: string) => ({
  'application/json': {
    example: {
      success: false,
      statusCode,
      message,
      error,
      timestamp: '2026-11-27T12:00:00.000Z',
      path: '/recurso',
    },
  },
});

export const ValidationErrorResponse: ApiResponseOptions = {
  status: 400,
  description: 'Dados enviados inválidos (formato, obrigatoriedade ou campos não permitidos)',
  content: errorExample(400, ['campo deve ser um e-mail válido'], 'Bad Request'),
};

export const UnauthorizedResponse: ApiResponseOptions = {
  status: 401,
  description: 'Token de acesso ausente, inválido ou expirado',
  content: errorExample(401, 'Unauthorized', 'Unauthorized'),
};

export const NotFoundResponse: ApiResponseOptions = {
  status: 404,
  description: 'Recurso não encontrado ou não pertence ao usuário autenticado',
  content: errorExample(404, 'Tarefa não encontrada', 'Not Found'),
};

export const ConflictResponse: ApiResponseOptions = {
  status: 409,
  description: 'Conflito com um registro já existente',
  content: errorExample(409, 'Este e-mail já está cadastrado', 'Conflict'),
};

export const ServiceUnavailableResponse: ApiResponseOptions = {
  status: 503,
  description: 'Integração externa não configurada (por exemplo, serviço de e-mail)',
  content: errorExample(503, 'Serviço de envio de e-mails não configurado', 'Service Unavailable'),
};

export const TooManyRequestsResponse: ApiResponseOptions = {
  status: 429,
  description: 'Limite de requisições excedido',
  content: errorExample(429, 'ThrottlerException: Too Many Requests', 'Too Many Requests'),
};

export const InternalErrorResponse: ApiResponseOptions = {
  status: 500,
  description: 'Erro interno inesperado no servidor',
  content: errorExample(500, 'Erro interno do servidor', 'InternalServerError'),
};

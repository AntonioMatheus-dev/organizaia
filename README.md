# OrganizaIA

Assistente inteligente de rotinas administrativas: uma aplicação web completa para organizar tarefas, interpretar solicitações em linguagem natural, gerar documentos profissionais e analisar arquivos PDF/TXT com Inteligência Artificial.

## Problema solucionado

Atividades administrativas repetitivas consomem tempo: elaborar textos, interpretar pedidos, organizar prazos, resumir documentos e acompanhar pendências. O OrganizaIA centraliza essas rotinas em um único ambiente, com IA para interpretar e estruturar informações — mas **sem executar ações sem autorização explícita do usuário**.

## Objetivos

- Reduzir o esforço manual na organização de atividades administrativas.
- Transformar solicitações em informações estruturadas, com prévia e confirmação.
- Manter cada usuário isolado em seu próprio ambiente de dados.
- Ser uma aplicação real, persistida em banco, testada e documentada — não uma demonstração visual.

## Funcionalidades implementadas

| Módulo | Recursos |
|---|---|
| Autenticação | Cadastro, login JWT, logout, perfil, alteração de dados e senha, recuperação de senha por e-mail (SMTP configurável) |
| Dashboard | Indicadores reais (total, pendentes, em andamento, concluídas, atrasadas), próximas do prazo, atividades recentes e produtividade dos últimos 7 dias |
| Tarefas | CRUD completo, status, prioridade, busca, filtros, ordenação, paginação e cálculo de atraso |
| Assistente IA | Conversas com contexto, classificação de intenção, extração de dados de tarefa, **prévia + token de confirmação** antes de salvar |
| Gerador de textos | 7 tipos de conteúdo, 4 tons, geração, edição, cópia, regeneração, correção gramatical, versão formal/resumida e rascunhos persistidos |
| Documentos | Upload de PDF/TXT com validação real, extração de texto, análise em seções e conversão de ações identificadas em tarefas |
| Histórico | Consulta e exclusão de conversas e rascunhos |

A IA **não grava diretamente no banco** e **nunca envia e-mails**. Toda operação passa pelos services de domínio e pela autorização do usuário. Integrações não configuradas retornam mensagens explicativas (`503`).

## Tecnologias utilizadas

**Frontend:** React 19, TypeScript, Vite, Tailwind CSS, React Router, Axios, Lucide React, Vitest, React Testing Library.

**Backend:** Node.js, NestJS, TypeScript, API REST, Prisma ORM, PostgreSQL, Class Validator, JWT, bcrypt, Nodemailer, Google Gemini (`@google/generative-ai`), `pdf-parse`, Jest, Supertest, Swagger/OpenAPI.

**Infraestrutura:** Docker, Docker Compose, PostgreSQL 16, Adminer, Nginx.

## Arquitetura

```
Browser (React + Vite)
   |  HTTPS/JSON + Authorization: Bearer <JWT>
   v
NestJS API
   Guards -> Controllers (DTOs) -> Services (regras de negócio) -> Prisma -> PostgreSQL
                         |
                         +-> IAProvider (interface) -> GeminiProvider (substituível)
                         +-> MailerService (SMTP por variáveis de ambiente)
```

O provedor de IA é injetado pelo token `IA_PROVIDER`. Para trocar Gemini por outro serviço, basta implementar a interface e alterar o binding no módulo — as regras de negócio não mudam.

### Estrutura de pastas

```
organizaIA/
├── docker-compose.yml
├── .env.example
├── README.md
├── docs/arquitetura.md
├── backend/
│   ├── Dockerfile
│   ├── prisma/{schema.prisma,migrations/}
│   └── src/
│       ├── main.ts, app.module.ts, app.controller.ts
│       ├── auth/            registro, login, me, recuperação de senha, JWT
│       ├── users/           perfil, e-mail e senha
│       ├── tasks/           CRUD, filtros, indicadores do dashboard
│       ├── conversations/   conversas do assistente
│       ├── messages/        mensagens persistidas
│       ├── documents/       upload, validação, extração e análise
│       ├── generated-content/  rascunhos de texto
│       ├── ai/              provedor, chat, classificação, geração, confirmação
│       ├── common/          filtro global, resposta padronizada, SMTP, utils, Swagger
│       └── database/        PrismaService
└── frontend/
    ├── Dockerfile, nginx.conf
    └── src/
        ├── api/, context/, router/, types/, utils/
        ├── components/{layout,ui,tasks}/
        └── pages/           Login, Register, Dashboard, Tasks, Assistant,
                             TextGenerator, Documents, History, Profile,
                             ForgotPassword, ResetPassword
```

### Modelagem do banco de dados

`User` 1—N `Task`, `Conversation` 1—N `Message`, e 1—N para `Document`, `GeneratedContent` e `PasswordResetToken`. Todas as consultas filtram por `userId` do JWT e usam `onDelete: Cascade`. Índices compostos em `(userId, status)`, `(userId, dueDate)`, `(userId, createdAt)`, `(userId, updatedAt)` e `(conversationId, createdAt)`. Tokens de redefinição são armazenados como hash SHA-256 com expiração de 1 hora e uso único.

O schema completo está em `backend/prisma/schema.prisma` e o documento de arquitetura em `docs/arquitetura.md`.

## Instalação e configuração

### 1. Pré-requisitos

- Node.js 20+ e npm
- Docker e Docker Compose (recomendado)
- PostgreSQL 16 apenas se quiser rodar sem Docker

### 2. Variáveis de ambiente

```bash
cp .env.example .env
```

Edite `.env` na raiz. Para executar sem Docker, copie também:

```bash
cp .env.example backend/.env
cp .env.example frontend/.env
```

Variáveis principais:

| Variável | Uso |
|---|---|
| `DATABASE_URL` | Conexão do backend com o PostgreSQL |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | Assinatura e validade do token |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Integração com IA (vazia desabilita com mensagem explicativa) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Envio de e-mails de recuperação (vazio desabilita) |
| `FRONTEND_URL` | Link enviado no e-mail de redefinição |
| `MAX_FILE_SIZE_MB` | Limite de upload |
| `CORS_ORIGIN` | Origem permitida no backend |
| `VITE_API_URL` | URL da API consumida pelo frontend; use `/api` em Docker (proxy no Nginx) ou `http://localhost:3001` no dev |
| `POSTGRES_PORT`, `API_PORT`, `WEB_PORT`, `ADMINER_PORT` | Portas publicadas pelo Compose |

**Nunca** commite `.env` nem credenciais reais. O `.gitignore` já os exclui.

### 3. Executando com Docker (recomendado)

```bash
docker compose up -d --build
```

| Serviço | URL |
|---|---|
| Frontend | http://localhost:4173 |
| API | http://localhost:3001 |
| Swagger | http://localhost:3001/docs |
| Adminer | http://localhost:8080 |

As migrations são aplicadas automaticamente na inicialização da API. Para acompanhar logs: `docker compose logs -f api`.

### 4. Executando sem Docker

```bash
# Banco (ajuste DATABASE_URL em backend/.env)
docker compose up -d db

cd backend
npm install
npx prisma generate
npm run prisma:deploy
npm run start:dev

# Em outro terminal
cd ../frontend
npm install
cp .env.example .env
npm run dev
```

Frontend em http://localhost:5173, API em http://localhost:3001.

### 5. Deploy em VPS

O arquivo `docker-compose.prod.yml` sobe PostgreSQL, API, frontend e Caddy. O Caddy faz proxy reverso: `/api/*` vai para a API e o restante para o frontend. Banco e API **não** publicam portas diretamente.

```bash
git clone https://github.com/SEU-USUARIO/organizaia.git
cd organizaia
cp .env.example .env
# edite .env: DOMAIN, JWT_SECRET, POSTGRES_PASSWORD, GEMINI_API_KEY, SMTP_*, FRONTEND_URL
chmod +x deploy.sh
./deploy.sh
```

- Com domínio: defina `DOMAIN=organizaia.seudominio.com`, aponte o DNS para o IP da VPS e libere as portas 80/443. O Caddy emite e renova o certificado automaticamente.
- Somente com IP: defina `DOMAIN=:80` e acesse `http://IP-DA-VPS`. Sem HTTPS, não use em produção com dados reais.
- Defina `FRONTEND_URL` com a URL pública para os links de redefinição de senha.
- Nunca versionar `.env`: ele contém senhas e chaves de API.

Para atualizar depois de um push: `git pull && docker compose -f docker-compose.prod.yml up -d --build`.

### 6. Deploy gratuito (Render + Neon)

Alternativa sem VPS, usando apenas contas gratuitas:

1. Crie um projeto PostgreSQL gratuito na **Neon** (https://neon.com). Copie a string de conexão **direct** e monte a URL com parâmetros: `postgresql://USUARIO:SENHA@HOST/DB?schema=public&sslmode=require`.
2. No **Render** (https://render.com), crie um **Blueprint** apontando para este repositório (arquivo `render.yaml`, branch `master`).
3. Preencha as variáveis pedidas: `DATABASE_URL` (da Neon), `CORS_ORIGIN` e `FRONTEND_URL` (URL do site, ex.: `https://organizaia-web.onrender.com`), `GEMINI_API_KEY`. SMTP é opcional.
4. O blueprint cria a API (Docker, plano free), o frontend (static site) e injeta a URL da API no build do frontend. As migrations rodam automaticamente na inicialização da API.

Limitações conhecidas dos planos gratuitos (2026): a API free dorme após 15 minutos e a primeira requisição pode levar ~1 minuto; a Render bloqueia SMTP nas portas 25/465/587, então a recuperação por e-mail exige um provedor HTTP de e-mail ou plano pago. O banco Neon free é permanente (1 GB por projeto, escala a zero após 5 min).

## Testes

```bash
# Backend
cd backend
npm test                 # testes unitários (Jest)
npm run test:e2e         # testes de API (Supertest + PostgreSQL real)

# Frontend
cd ../frontend
npm test                 # Vitest + React Testing Library
```

Bateria atual: **39 testes unitários** e **32 testes e2e** no backend, **11 testes** no frontend. Os e2e usam PostgreSQL real e um servidor SMTP local para validar o envio de e-mails; os fluxos de IA usam um provedor falso, sem exigir chave de API.

## Segurança

- Senhas com bcrypt (12 rounds) e tokens JWT; rotas protegidas por guard global, com endpoints públicos marcados explicitamente.
- Isolamento por usuário em todas as consultas; recursos de outro usuário retornam `404`.
- Validação com `whitelist` e `forbidNonWhitelisted`, filtro global de exceções e respostas padronizadas.
- Limitação de requisições nos endpoints de IA e limite de tamanho nos uploads.
- Upload em memória: extensão, MIME e assinatura do arquivo são validados; nada é gravado em disco.
- Conteúdo de documentos tratado como dado não confiável nos prompts.
- Criação de tarefa pela IA exibe prévia e token de confirmação; a gravação vai sempre pelo `TasksService`.

## Capturas de tela

Este repositório não inclui capturas de tela geradas automaticamente. Com a stack em execução, capture as telas de Dashboard, Minhas tarefas, Assistente IA e Documentos e adicione-as em `docs/screenshots/` antes de publicar no GitHub.

## Limitações conhecidas

- Para usar IA e recuperação de senha de verdade, é necessário fornecer `GEMINI_API_KEY` e credenciais SMTP válidas. Sem elas, a interface mostra mensagens explicativas.
- O Docker Compose publica o Postgres na porta 5432 por padrão; se houver um PostgreSQL local ocupando essa porta, defina `POSTGRES_PORT=5433` no `.env`.
- O extrator de PDF é testado no fluxo HTTP com mock e validado separadamente com extração real, por incompatibilidade do PDF.js bundlado com o ambiente Jest CommonJS.

## Licença

MIT.

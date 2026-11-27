# OrganizaIA — Documento Técnico de Arquitetura

**Versão:** 1.0 — FASE 1 (Planejamento e Arquitetura)

## 1. Análise de requisitos

| Dimensão | Decisão |
|---|---|
| Tipo de sistema | SPA + API REST, multi-usuário com isolamento de dados |
| Persistência | PostgreSQL via Prisma (relacional, adequado às entidades e relacionamentos) |
| Autenticação | JWT (access token) + bcrypt para hash de senha |
| IA | Google Gemini **isolada no backend**, atrás de interface `IAProvider` |
| Segurança | Validação Class Validator, guards por usuário, rate limiting, sanitização de uploads |
| Testes | Jest/Supertest (backend), Vitest/RTL (frontend) |

**Regras críticas extraídas:** (a) nenhuma operação de IA escreve diretamente no banco — toda ação passa pelo service de domínio; (b) criação de tarefa via IA exige prévia + confirmação explícita; (c) arquivos são temporários e removidos após processamento; (d) conteúdo de documento é **dado não confiável**, nunca instrução.

## 2. Arquitetura proposta (visão geral)

```
                    +-----------------------------+
                    |   Browser (React + Vite)    |
                    |  Tailwind + React Router    |
                    +--------------+--------------+
                                   | HTTPS / JSON (Axios)
                                   | Authorization: Bearer <JWT>
                    +--------------v--------------+
                    |      NestJS API (REST)       |
                    |  Guards -> Controllers ->    |
                    |  Services -> Prisma           |
                    +-------+--------------+-------+
                            |              |
                +-----------v-------+    +-----v--------------+
                |  PostgreSQL       |    |  IAProvider (iface)|
                |   (Prisma)        |    |  -> GeminiProvider  |
                +-------------------+    +--------------------+
                                              |
                                     (substituível no futuro)
```

**Camadas do backend:** `Controller` (HTTP/DTO) -> `Service` (regras de negócio + autorização) -> `Prisma` (dados). A camada de IA é um módulo independente injetado via interface, sem conhecer Prisma.

## 3. Estrutura de diretórios

```
organizaIA/
├── docker-compose.yml            # Postgres + (opcional) app
├── .env.example                  # sem credenciais reais
├── README.md
│
├── backend/
│   ├── Dockerfile
│   ├── package.json
│   ├── tsconfig.json
│   ├── nest-cli.json
│   ├── jest.config.js
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── migrations/
│   │   └── seed.ts
│   └── src/
│       ├── main.ts                         # bootstrap, Swagger, CORS, ValidationPipe
│       ├── app.module.ts
│       ├── auth/
│       │   ├── auth.module.ts
│       │   ├── auth.controller.ts
│       │   ├── auth.service.ts
│       │   ├── jwt.strategy.ts
│       │   ├── jwt-auth.guard.ts
│       │   ├── current-user.decorator.ts
│       │   └── dto/
│       ├── users/
│       │   ├── users.module.ts
│       │   ├── users.service.ts
│       │   ├── users.controller.ts
│       │   └── dto/
│       ├── tasks/
│       │   ├── tasks.module.ts
│       │   ├── tasks.controller.ts
│       │   ├── tasks.service.ts
│       │   ├── dto/
│       │   └── tasks.service.spec.ts
│       ├── conversations/
│       ├── messages/
│       ├── documents/
│       │   ├── documents.module.ts
│       │   ├── documents.controller.ts
│       │   ├── documents.service.ts
│       │   └── dto/
│       ├── generated-content/
│       ├── ai/
│       │   ├── ai.module.ts
│       │   ├── ai.controller.ts
│       │   ├── ai.service.ts
│       │   ├── ia-provider.interface.ts     # abstração
│       │   ├── gemini.provider.ts           # implementação
│       │   └── prompts/
│       ├── common/
│       │   ├── filters/all-exceptions.filter.ts
│       │   ├── interceptors/response.interceptor.ts
│       │   └── guards/
│       └── database/
│           └── prisma.service.ts
│
└── frontend/
    ├── Dockerfile
    ├── package.json
    ├── vite.config.ts
    ├── tailwind.config.js
    ├── index.html
    └── src/
        ├── main.tsx
        ├── App.tsx
        ├── router/
        ├── api/
        │   ├── client.ts                    # Axios + interceptor JWT
        │   └── *.api.ts
        ├── context/AuthContext.tsx
        ├── components/
        │   ├── layout/
        │   ├── ui/
        │   └── tasks/
        ├── pages/
        └── types/
```

## 4. Modelagem do banco de dados

```prisma
model User {
  id           String   @id @default(uuid())
  name         String
  email        String   @unique
  passwordHash String
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  tasks          Task[]
  conversations  Conversation[]
  documents      Document[]
  generatedTexts GeneratedContent[]
}

model Task {
  id          String    @id @default(uuid())
  userId      String
  title       String
  description String?
  category    String?
  priority    Priority  @default(MEDIA)
  status      Status    @default(PENDENTE)
  dueDate     DateTime?
  completedAt DateTime?
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId, status])
  @@index([userId, dueDate])
  @@index([userId, createdAt])
}

enum Priority { BAIXA MEDIA ALTA URGENTE }
enum Status   { PENDENTE EM_ANDAMENTO CONCLUIDA }

model Conversation {
  id        String   @id @default(uuid())
  userId    String
  title     String
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  user     User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  messages Message[]

  @@index([userId, updatedAt])
}

model Message {
  id             String   @id @default(uuid())
  conversationId String
  role           Role
  content        String
  createdAt      DateTime @default(now())

  conversation Conversation @relation(fields: [conversationId], references: [id], onDelete: Cascade)

  @@index([conversationId, createdAt])
}

enum Role { USER ASSISTANT SYSTEM }

model Document {
  id           String         @id @default(uuid())
  userId       String
  originalName String
  mimeType     String
  fileSize     Int
  summary      String?
  analysis     Json?
  status       DocumentStatus @default(PROCESSANDO)
  createdAt    DateTime       @default(now())

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId, createdAt])
}

enum DocumentStatus { PROCESSANDO CONCLUIDO ERRO }

model GeneratedContent {
  id        String        @id @default(uuid())
  userId    String
  title     String
  type      ContentType
  content   String
  status    DraftStatus   @default(RASCUNHO)
  createdAt DateTime      @default(now())
  updatedAt DateTime      @updatedAt

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId, createdAt])
}

enum ContentType {
  EMAIL_PROFISSIONAL COMUNICADO_ADMINISTRATIVO AVISO_INSTITUCIONAL
  SOLICITACAO_FORMAL ATA_REUNIAO RELATORIO_SIMPLES MENSAGEM_PROFISSIONAL
}
enum DraftStatus { RASCUNHO FINALIZADO }
```

**Relacionamentos:** `User 1—N Task`, `User 1—N Conversation 1—N Message`, `User 1—N Document`, `User 1—N GeneratedContent`. `onDelete: Cascade` garante limpeza. Toda consulta é filtrada por `userId` do JWT. Índices compostos cobrem os filtros mais comuns (status, prazo, ordenação temporal).

## 5. Fluxo de funcionamento

**5.1 Autenticação:** register -> hash bcrypt -> salva User -> login -> valida senha -> JWT com `sub=userId` -> rotas protegidas pelo `JwtAuthGuard` -> `CurrentUser` injetado -> services filtram por `userId`.

**5.2 Tarefas:** DTO validado -> controller -> service aplica regras (ex.: `concluida => completedAt=now`; atrasada calculada como `dueDate < now && status != CONCLUIDA`) -> Prisma -> resposta padronizada.

**5.3 IA (fluxo crítico):**
```
Usuario -> POST /ai/chat -> AiService -> IAProvider.completar(...)
        -> resposta com intent + dados estruturados
        -> SE intent=CRIAR_TAREFA: retorna { tipo:'PREVIA', tarefa, confirmationToken }
        -> frontend exibe previa -> usuario confirma
        -> POST /tasks (rota normal, com autorizacao) -> grava no banco
```
A IA **nunca** chama o repositório; ela apenas propõe. A gravação vai sempre pelo `TasksService`.

**5.4 Documentos:** upload (Multipart) -> validacao MIME + assinatura do arquivo + limite de tamanho -> extrator PDF/TXT -> texto tratado como dado (delimitado em prompt, com instrucao de ignorar comandos embutidos) -> Gemini -> analise em secoes -> salva metadados+resumo -> **remove arquivo temporario**.

**5.5 Geracao de textos:** parametros validados -> prompt montado -> Gemini -> texto salvo como `GeneratedContent` (status RASCUNHO) -> edicao/copia/regeneracao/correcao no frontend -> PATCH persiste.

## 6. Dependencias principais

**Backend:** `@nestjs/{core,common,jwt,passport,swagger,config,throttler,platform-express}`, `prisma`, `@prisma/client`, `class-validator`, `class-transformer`, `bcrypt`, `passport-jwt`, `@google/generative-ai`, `multer`, `pdf-parse`, `jest`, `supertest`.

**Frontend:** `react`, `react-dom`, `react-router-dom`, `axios`, `typescript`, `vite`, `tailwindcss`, `lucide-react` (icones), `@vitejs/plugin-react`, `vitest`, `@testing-library/react`.

**Infra:** Node 20+, PostgreSQL 16, Docker Compose.

**Variaveis de ambiente (.env.example):** `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `GEMINI_API_KEY`, `PORT`, `MAX_FILE_SIZE_MB`, `CORS_ORIGIN`, `SMTP_*` (opcionais).

## 7. Decisoes e requisitos de seguranca

- `ValidationPipe` global com `whitelist: true` e `forbidNonWhitelisted: true`.
- `AllExceptionsFilter` padroniza erros (status, mensagem, timestamp) sem vazar stack em producao.
- `ThrottlerGuard` aplicado especificamente aos endpoints de IA.
- Upload: verificacao de MIME **e** magic bytes, tamanho limitado, diretorio temporario fora do `public`.
- Prompt injection mitigado por delimitacao explicita e instrucao de tratar conteudo como dado.
- Chaves apenas no backend, via `ConfigService`, nunca no bundle frontend.

## 8. Proxima fase

**FASE 2 — Backend e banco de dados:** configurar NestJS + Prisma + PostgreSQL, gerar migrations, implementar auth (registro/login/me), CRUD completo de tarefas com regras de negocio e testes Jest/Supertest.

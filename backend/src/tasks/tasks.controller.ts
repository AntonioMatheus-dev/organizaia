import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import {
  NotFoundResponse,
  UnauthorizedResponse,
  ValidationErrorResponse,
} from '../common/swagger/responses';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { CreateTaskDto } from './dto/create-task.dto';
import { QueryTasksDto } from './dto/query-tasks.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { UpdateTaskPriorityDto } from './dto/update-task-priority.dto';
import { UpdateTaskStatusDto } from './dto/update-task-status.dto';
import { TasksService } from './tasks.service';

const taskExample = {
  id: '8d9094cc-3f4c-4a17-ada8-8b142b0c8b28',
  userId: '9d7bbe67-2527-4554-a0ba-12733aa8baf1',
  title: 'Entregar relatório mensal',
  description: null,
  category: 'Relatórios',
  priority: 'ALTA',
  status: 'PENDENTE',
  dueDate: '2026-12-01T17:00:00.000Z',
  completedAt: null,
  createdAt: '2026-11-27T12:00:00.000Z',
  updatedAt: '2026-11-27T12:00:00.000Z',
  isOverdue: false,
};

const responseExample = (data: unknown) => ({
  success: true,
  data,
  timestamp: '2026-11-27T12:00:00.000Z',
});

@ApiTags('Tarefas')
@ApiBearerAuth()
@Controller('tasks')
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Post()
  @ApiOperation({ summary: 'Cria uma nova tarefa para o usuário autenticado' })
  @ApiResponse({ status: 201, description: 'Tarefa criada', content: { 'application/json': { example: responseExample(taskExample) } } })
  @ApiResponse(ValidationErrorResponse)
  @ApiResponse(UnauthorizedResponse)
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateTaskDto) {
    return this.tasksService.create(user.id, dto);
  }

  @Get('stats')
  @ApiOperation({ summary: 'Retorna indicadores e listas usados pelo dashboard' })
  @ApiResponse({
    status: 200,
    description: 'Indicadores calculados a partir das tarefas do usuário',
    content: {
      'application/json': {
        example: responseExample({
          total: 10,
          pending: 3,
          inProgress: 2,
          completed: 5,
          overdue: 1,
          upcoming: [taskExample],
          recent: [taskExample],
          weeklyProductivity: [{ date: '2026-11-27', completed: 2 }],
        }),
      },
    },
  })
  @ApiResponse(UnauthorizedResponse)
  dashboard(@CurrentUser() user: AuthenticatedUser) {
    return this.tasksService.getDashboard(user.id);
  }

  @Get()
  @ApiOperation({ summary: 'Lista tarefas com busca, filtros, ordenação e paginação' })
  @ApiResponse({
    status: 200,
    description: 'Lista paginada de tarefas',
    content: {
      'application/json': {
        example: responseExample({ items: [taskExample], total: 1, page: 1, limit: 20, totalPages: 1 }),
      },
    },
  })
  @ApiResponse(ValidationErrorResponse)
  @ApiResponse(UnauthorizedResponse)
  findAll(@CurrentUser() user: AuthenticatedUser, @Query() query: QueryTasksDto) {
    return this.tasksService.findAll(user.id, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Retorna uma tarefa do usuário autenticado' })
  @ApiResponse({ status: 200, description: 'Tarefa encontrada', content: { 'application/json': { example: responseExample(taskExample) } } })
  @ApiResponse(UnauthorizedResponse)
  @ApiResponse(NotFoundResponse)
  findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.tasksService.findOne(user.id, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Atualiza campos de uma tarefa' })
  @ApiResponse({ status: 200, description: 'Tarefa atualizada', content: { 'application/json': { example: responseExample(taskExample) } } })
  @ApiResponse(ValidationErrorResponse)
  @ApiResponse(UnauthorizedResponse)
  @ApiResponse(NotFoundResponse)
  update(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: UpdateTaskDto) {
    return this.tasksService.update(user.id, id, dto);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Altera o status e gerencia a data de conclusão' })
  @ApiResponse({ status: 200, description: 'Status atualizado', content: { 'application/json': { example: responseExample({ ...taskExample, status: 'CONCLUIDA', completedAt: '2026-11-27T12:30:00.000Z' }) } } })
  @ApiResponse(ValidationErrorResponse)
  @ApiResponse(UnauthorizedResponse)
  @ApiResponse(NotFoundResponse)
  updateStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateTaskStatusDto,
  ) {
    return this.tasksService.updateStatus(user.id, id, dto);
  }

  @Patch(':id/priority')
  @ApiOperation({ summary: 'Altera a prioridade de uma tarefa' })
  @ApiResponse({ status: 200, description: 'Prioridade atualizada', content: { 'application/json': { example: responseExample({ ...taskExample, priority: 'URGENTE' }) } } })
  @ApiResponse(ValidationErrorResponse)
  @ApiResponse(UnauthorizedResponse)
  @ApiResponse(NotFoundResponse)
  updatePriority(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateTaskPriorityDto,
  ) {
    return this.tasksService.updatePriority(user.id, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Exclui uma tarefa do usuário autenticado' })
  @ApiResponse({
    status: 200,
    description: 'Tarefa excluída',
    content: {
      'application/json': {
        example: responseExample({ message: 'Tarefa excluída com sucesso', id: taskExample.id }),
      },
    },
  })
  @ApiResponse(UnauthorizedResponse)
  @ApiResponse(NotFoundResponse)
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.tasksService.remove(user.id, id);
  }
}

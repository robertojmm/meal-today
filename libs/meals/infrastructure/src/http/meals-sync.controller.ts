import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBody, ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';

import { AuthGuard, CurrentUser, type SessionUser } from '@meal-today/auth';
import type { UnknownAny } from '@meal-today/custom-types';
import {
  PullChangesQuery,
  type PulledChanges,
  PushChangesUseCase,
  type PushedChanges,
} from '@meal-today/meals-application';
import type { FieldChange } from '@meal-today/meals-sync';
import { SchemaValidationPipe } from '@meal-today/schema-validation-pipe';

import {
  type PullChangesRequest,
  PullChangesRequestSchema,
  PullChangesResponseSchema,
  type PushChangesRequest,
  PushChangesRequestSchema,
  PushChangesResponseSchema,
} from './meals-sync.schemas';

@ApiTags('meals v1')
@Controller('v1/meals/sync')
@UseGuards(AuthGuard)
export class MealsSyncController {
  constructor(
    @Inject(PushChangesUseCase) private readonly pushChanges: PushChangesUseCase,
    @Inject(PullChangesQuery) private readonly pullChanges: PullChangesQuery,
  ) {}

  @Post('push')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Keeps the changes a device made, each only if it is still the latest' })
  @ApiBody({ schema: PushChangesRequestSchema.getSchema() as UnknownAny })
  @ApiOkResponse({ schema: PushChangesResponseSchema.getSchema() as UnknownAny })
  push(
    @CurrentUser() user: SessionUser,
    @Body(new SchemaValidationPipe(PushChangesRequestSchema)) request: PushChangesRequest,
  ): Promise<PushedChanges> {
    return this.pushChanges.execute({
      userId: user.id,
      changes: request.changes.map(
        change => ({ ...change, value: change.value ?? null }) as FieldChange,
      ),
    });
  }

  @Get('pull')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Gives the fields changed after a cursor, in pages' })
  @ApiQuery({ name: 'since', required: false, type: String })
  @ApiOkResponse({ schema: PullChangesResponseSchema.getSchema() as UnknownAny })
  pull(
    @CurrentUser() user: SessionUser,
    @Query(new SchemaValidationPipe(PullChangesRequestSchema)) request: PullChangesRequest,
  ): Promise<PulledChanges> {
    return this.pullChanges.execute({ userId: user.id, since: Number(request.since ?? 0) });
  }
}

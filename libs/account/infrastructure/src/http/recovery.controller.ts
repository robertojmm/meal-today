import { Body, Controller, Header, HttpCode, HttpStatus, Inject, Post } from '@nestjs/common';
import {
  ApiBody,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { RecoverAccountUseCase, type RecoveryCodeView } from '@meal-today/account-application';
import { LimitRequests } from '@meal-today/auth';
import type { UnknownAny } from '@meal-today/custom-types';
import { SchemaValidationPipe } from '@meal-today/schema-validation-pipe';

import {
  type RecoverAccountRequest,
  RecoverAccountRequestSchema,
  RecoveryCodeResponseSchema,
} from './account.schemas';

export const RECOVERY_LIMIT = { max: 10, windowInSeconds: 15 * 60 };

@ApiTags('account v1')
@Controller('v1/account/recover')
export class RecoveryController {
  constructor(
    @Inject(RecoverAccountUseCase)
    private readonly recoverAccount: RecoverAccountUseCase,
  ) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @LimitRequests({ name: 'recoveries', ...RECOVERY_LIMIT })
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      'Sets a new password with the recovery code, signs out everywhere, and gives a new code',
  })
  @ApiBody({ schema: RecoverAccountRequestSchema.getSchema() as UnknownAny })
  @ApiOkResponse({ schema: RecoveryCodeResponseSchema.getSchema() as UnknownAny })
  @ApiUnauthorizedResponse({ description: 'The name and the code do not go together' })
  @ApiTooManyRequestsResponse({ description: 'Too many attempts from the same place' })
  recover(
    @Body(new SchemaValidationPipe(RecoverAccountRequestSchema)) request: RecoverAccountRequest,
  ): Promise<RecoveryCodeView> {
    return this.recoverAccount.execute(request);
  }
}

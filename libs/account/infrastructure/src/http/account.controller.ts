import { Controller, Get, Header, Inject, Post, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags, ApiTooManyRequestsResponse } from '@nestjs/swagger';

import {
  CreateRecoveryCodeUseCase,
  GetRecoveryCodeStatusQuery,
  type RecoveryCodeStatusView,
  type RecoveryCodeView,
} from '@meal-today/account-application';
import { AuthGuard, CurrentUser, LimitRequests, type SessionUser } from '@meal-today/auth';
import type { UnknownAny } from '@meal-today/custom-types';

import { RecoveryCodeResponseSchema, RecoveryCodeStatusResponseSchema } from './account.schemas';

export const RECOVERY_CODE_LIMIT = { max: 10, windowInSeconds: 60 };

@ApiTags('account v1')
@Controller('v1/account')
@UseGuards(AuthGuard)
export class AccountController {
  constructor(
    @Inject(GetRecoveryCodeStatusQuery)
    private readonly getRecoveryCodeStatus: GetRecoveryCodeStatusQuery,
    @Inject(CreateRecoveryCodeUseCase)
    private readonly createRecoveryCode: CreateRecoveryCodeUseCase,
  ) {}

  @Get('recovery-code')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Tells whether the user has a recovery code, never the code' })
  @ApiOkResponse({ schema: RecoveryCodeStatusResponseSchema.getSchema() as UnknownAny })
  findRecoveryCode(@CurrentUser() user: SessionUser): Promise<RecoveryCodeStatusView> {
    return this.getRecoveryCodeStatus.execute({ userId: user.id });
  }

  @Post('recovery-code')
  @LimitRequests({ name: 'recovery-codes', ...RECOVERY_CODE_LIMIT })
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Makes a new recovery code, and the one before stops working' })
  @ApiOkResponse({ schema: RecoveryCodeResponseSchema.getSchema() as UnknownAny })
  @ApiTooManyRequestsResponse({ description: 'Too many codes made from the same place' })
  newRecoveryCode(@CurrentUser() user: SessionUser): Promise<RecoveryCodeView> {
    return this.createRecoveryCode.execute({ userId: user.id });
  }
}

import { Body, Controller, Get, Header, Inject, Put, UseGuards } from '@nestjs/common';
import { ApiBody, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import {
  ChangeAvatarUseCase,
  GetProfileQuery,
  type ProfileView,
} from '@meal-today/account-application';
import { AuthGuard, CurrentUser, type SessionUser } from '@meal-today/auth';
import type { UnknownAny } from '@meal-today/custom-types';
import { SchemaValidationPipe } from '@meal-today/schema-validation-pipe';

import {
  type ChangeAvatarRequest,
  ChangeAvatarRequestSchema,
  ProfileResponseSchema,
} from './account.schemas';

@ApiTags('account v1')
@Controller('v1/account/profile')
@UseGuards(AuthGuard)
export class ProfileController {
  constructor(
    @Inject(GetProfileQuery) private readonly getProfile: GetProfileQuery,
    @Inject(ChangeAvatarUseCase) private readonly changeAvatar: ChangeAvatarUseCase,
  ) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'What others see of the user: the avatar, the one by default if none' })
  @ApiOkResponse({ schema: ProfileResponseSchema.getSchema() as UnknownAny })
  find(@CurrentUser() user: SessionUser): Promise<ProfileView> {
    return this.getProfile.execute({ userId: user.id });
  }

  @Put('avatar')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Picks the avatar: a DiceBear style and a seed to draw it from' })
  @ApiBody({ schema: ChangeAvatarRequestSchema.getSchema() as UnknownAny })
  @ApiOkResponse({ schema: ProfileResponseSchema.getSchema() as UnknownAny })
  change(
    @CurrentUser() user: SessionUser,
    @Body(new SchemaValidationPipe(ChangeAvatarRequestSchema)) request: ChangeAvatarRequest,
  ): Promise<ProfileView> {
    return this.changeAvatar.execute({ userId: user.id, ...request });
  }
}

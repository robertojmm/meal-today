import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBody, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { AuthGuard, CurrentUser, type SessionUser } from '@meal-today/auth';
import type { UnknownAny } from '@meal-today/custom-types';
import {
  type FamilyLinkView,
  type FamilyView,
  GetFamilyLinkQuery,
  GetFamilyQuery,
  JoinFamilyUseCase,
  LeaveFamilyUseCase,
  type SharedLink,
  ShareFamilyLinkUseCase,
} from '@meal-today/meals-application';
import { SchemaValidationPipe } from '@meal-today/schema-validation-pipe';

import {
  FamilyLinkResponseSchema,
  FamilyResponseSchema,
  type LeaveRequest,
  LeaveRequestSchema,
  type LinkParams,
  LinkParamsSchema,
  SharedLinkResponseSchema,
} from './family.schemas';

@ApiTags('family v1')
@Controller('v1/family')
@UseGuards(AuthGuard)
export class FamilyController {
  constructor(
    @Inject(GetFamilyQuery) private readonly getFamily: GetFamilyQuery,
    @Inject(ShareFamilyLinkUseCase) private readonly shareLink: ShareFamilyLinkUseCase,
    @Inject(GetFamilyLinkQuery) private readonly getLink: GetFamilyLinkQuery,
    @Inject(JoinFamilyUseCase) private readonly joinFamily: JoinFamilyUseCase,
    @Inject(LeaveFamilyUseCase) private readonly leaveFamily: LeaveFamilyUseCase,
  ) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Who is in your family, and the link to join it while it lasts' })
  @ApiOkResponse({ schema: FamilyResponseSchema.getSchema() as UnknownAny })
  find(@CurrentUser() user: SessionUser): Promise<FamilyView> {
    return this.getFamily.execute({ userId: user.id });
  }

  @Post('link')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Makes a new link to join your family, replacing the one before' })
  @ApiOkResponse({ schema: SharedLinkResponseSchema.getSchema() as UnknownAny })
  share(@CurrentUser() user: SessionUser): Promise<SharedLink> {
    return this.shareLink.execute({ userId: user.id });
  }

  @Get('links/:token')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Who is in the family a link leads to, before joining it' })
  @ApiOkResponse({ schema: FamilyLinkResponseSchema.getSchema() as UnknownAny })
  open(
    @CurrentUser() user: SessionUser,
    @Param(new SchemaValidationPipe(LinkParamsSchema)) params: LinkParams,
  ): Promise<FamilyLinkView> {
    return this.getLink.execute({ userId: user.id, token: params.token });
  }

  @Post('links/:token/join')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Joins the family a link leads to, bringing your recipes' })
  async join(
    @CurrentUser() user: SessionUser,
    @Param(new SchemaValidationPipe(LinkParamsSchema)) params: LinkParams,
  ): Promise<void> {
    await this.joinFamily.execute({ userId: user.id, token: params.token });
  }

  @Post('leave')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Leaves your family, with a copy of the recipes or without one' })
  @ApiBody({ schema: LeaveRequestSchema.getSchema() as UnknownAny })
  async leave(
    @CurrentUser() user: SessionUser,
    @Body(new SchemaValidationPipe(LeaveRequestSchema)) request: LeaveRequest,
  ): Promise<void> {
    await this.leaveFamily.execute({ userId: user.id, keepCopy: request.keepCopy });
  }
}

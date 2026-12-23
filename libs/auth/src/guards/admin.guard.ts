import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';

import { isAdmin } from '../admin';
import { REQUEST_SESSION_KEY } from '../auth.constants';
import type { LoggedUserRequest } from './auth.guard';

@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const { user } = context.switchToHttp().getRequest<LoggedUserRequest>()[REQUEST_SESSION_KEY];

    if (!isAdmin(user)) {
      throw new ForbiddenException();
    }

    return true;
  }
}

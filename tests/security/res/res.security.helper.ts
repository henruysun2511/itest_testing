import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from 'common/guards/role.guard';
import type { UserRole } from 'common/enums/user-role.enum';

// Controller imports load the shared config barrel. Policy tests need no Redis client.
jest.mock('@be/config/redis.config', () => ({ __esModule: true, default: {} }));

export function canAccess(controller: Function, handler: Function, roleName: UserRole): boolean {
  const context = {
    getClass: () => controller,
    getHandler: () => handler,
    switchToHttp: () => ({ getRequest: () => ({ user: { roleName } }) }),
  } as unknown as ExecutionContext;

  return new RolesGuard(new Reflector()).canActivate(context);
}

import {
  CanActivate, createParamDecorator, ExecutionContext, Inject, Injectable, SetMetadata, UnauthorizedException, ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Principal } from './principal';

export const ROLES = 'roles';
/** Restrict a route to roles; no decorator = any signed-in user. */
export const Roles = (...roles: Principal['role'][]) => SetMetadata(ROLES, roles);
export const PUBLIC = 'public';
export const Public = () => SetMetadata(PUBLIC, true);

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(@Inject(JwtService) private jwt: JwtService, @Inject(Reflector) private reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC, [ctx.getHandler(), ctx.getClass()])) return true;
    const req = ctx.switchToHttp().getRequest();
    const token = (req.headers.authorization ?? '').replace(/^Bearer /, '');
    if (!token) throw new UnauthorizedException();
    let principal: Principal;
    try {
      const p = this.jwt.verify(token);
      principal = { userId: p.sub, role: p.role, sourceId: p.sourceId ?? null };
    } catch {
      throw new UnauthorizedException();
    }
    const roles = this.reflector.getAllAndOverride<Principal['role'][]>(ROLES, [ctx.getHandler(), ctx.getClass()]);
    if (roles?.length && !roles.includes(principal.role)) throw new ForbiddenException();
    req.principal = principal;
    return true;
  }
}

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): Principal =>
  ctx.switchToHttp().getRequest().principal);

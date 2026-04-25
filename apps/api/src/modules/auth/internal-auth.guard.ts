import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class InternalAuthGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}
  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest();
    const provided = req.headers['x-internal-secret'];
    const expected = this.config.getOrThrow<string>('INTERNAL_API_SECRET');
    if (!provided || provided !== expected) {
      throw new UnauthorizedException({
        error: { code: 'INTERNAL_AUTH_FAILED', message: 'Bad internal secret' },
      });
    }
    return true;
  }
}

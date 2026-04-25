import { Body, Controller, HttpCode, Post, UseGuards, UsePipes } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { RegisterInput, UpsertOAuthInput, VerifyCredentialsInput } from '@app/shared';
import { AuthService } from './auth.service';
import { InternalAuthGuard } from './internal-auth.guard';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { Public } from '../../common/public.decorator';

@ApiTags('auth')
@Public()
@UseGuards(InternalAuthGuard)
@Controller('auth')
export class AuthController {
  constructor(private readonly svc: AuthService) {}

  @Post('register')
  @HttpCode(201)
  @UsePipes(new ZodValidationPipe(RegisterInput))
  register(@Body() body: RegisterInput) {
    return this.svc.register(body);
  }

  @Post('verify-credentials')
  @HttpCode(200)
  @UsePipes(new ZodValidationPipe(VerifyCredentialsInput))
  async verify(@Body() body: VerifyCredentialsInput) {
    const user = await this.svc.verifyCredentials(body);
    if (!user) return { user: null };
    return { user };
  }

  @Post('upsert-oauth')
  @HttpCode(200)
  @UsePipes(new ZodValidationPipe(UpsertOAuthInput))
  upsert(@Body() body: UpsertOAuthInput) {
    return this.svc.upsertOAuth(body);
  }
}

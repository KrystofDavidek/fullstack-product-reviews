import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UsersService } from './users.service';
import { CurrentUser, AuthUser } from '../../common/current-user.decorator';

@ApiTags('me')
@ApiBearerAuth()
@Controller('me')
export class UsersController {
  constructor(private readonly svc: UsersService) {}

  @Get()
  me(@CurrentUser() user: AuthUser) {
    return this.svc.getById(user.id);
  }

  @Get('reviews')
  myReviews(@CurrentUser() user: AuthUser) {
    return this.svc.listMyReviews(user.id);
  }
}

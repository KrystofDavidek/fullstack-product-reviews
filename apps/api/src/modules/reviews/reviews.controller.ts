import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CreateReviewInput, ReviewsListQuery, UpdateReviewInput } from '@app/shared';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { CurrentUser, AuthUser } from '../../common/current-user.decorator';
import { Public } from '../../common/public.decorator';
import { ReviewsService } from './reviews.service';

@ApiTags('reviews')
@Controller()
export class ReviewsController {
  constructor(private readonly svc: ReviewsService) {}

  @Public()
  @Get('products/:slug/reviews')
  list(
    @Param('slug') slug: string,
    @Query(new ZodValidationPipe(ReviewsListQuery)) q: ReviewsListQuery,
  ) {
    return this.svc.listForSlug(slug, q);
  }

  @ApiBearerAuth()
  @Post('products/:slug/reviews')
  create(
    @Param('slug') slug: string,
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(CreateReviewInput)) body: CreateReviewInput,
  ) {
    return this.svc.create(slug, user, body);
  }

  @ApiBearerAuth()
  @Patch('reviews/:id')
  update(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(UpdateReviewInput)) body: UpdateReviewInput,
  ) {
    return this.svc.update(id, user, body);
  }

  @ApiBearerAuth()
  @Delete('reviews/:id')
  @HttpCode(204)
  async remove(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    await this.svc.delete(id, user);
  }
}

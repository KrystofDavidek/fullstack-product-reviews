import { Module } from '@nestjs/common';
import { ReviewsController } from './reviews.controller';
import { drizzleReviewsRepo, ReviewsService, REVIEWS_REPO } from './reviews.service';
import { DB } from '../../db/db.module';
import type { Db } from '../../db/client';

@Module({
  controllers: [ReviewsController],
  providers: [
    ReviewsService,
    { provide: REVIEWS_REPO, inject: [DB], useFactory: (db: Db) => drizzleReviewsRepo(db) },
  ],
})
export class ReviewsModule {}

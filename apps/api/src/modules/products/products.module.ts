import { Module } from '@nestjs/common';
import { ProductsController } from './products.controller';
import { drizzleProductsRepo, ProductsService, PRODUCTS_REPO } from './products.service';
import { DB } from '../../db/db.module';
import type { Db } from '../../db/client';

@Module({
  controllers: [ProductsController],
  providers: [
    ProductsService,
    { provide: PRODUCTS_REPO, inject: [DB], useFactory: (db: Db) => drizzleProductsRepo(db) },
  ],
  exports: [ProductsService],
})
export class ProductsModule {}

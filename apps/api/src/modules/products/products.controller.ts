import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ProductsListQuery } from '@app/shared';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { ProductsService } from './products.service';
import { Public } from '../../common/public.decorator';

@ApiTags('products')
@Public()
@Controller('products')
export class ProductsController {
  constructor(private readonly svc: ProductsService) {}

  @Get()
  list(@Query(new ZodValidationPipe(ProductsListQuery)) q: ProductsListQuery) {
    return this.svc.list(q);
  }

  @Get(':slug')
  bySlug(@Param('slug') slug: string) {
    return this.svc.getBySlug(slug);
  }
}

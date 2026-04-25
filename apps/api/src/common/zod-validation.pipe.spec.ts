import { ZodValidationPipe } from './zod-validation.pipe';
import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';

describe('ZodValidationPipe', () => {
  const schema = z.object({ a: z.string() });
  it('returns parsed value when valid', () => {
    const pipe = new ZodValidationPipe(schema);
    expect(pipe.transform({ a: 'x' })).toEqual({ a: 'x' });
  });
  it('throws BadRequestException with code VALIDATION_FAILED on invalid input', () => {
    const pipe = new ZodValidationPipe(schema);
    try {
      pipe.transform({ a: 1 });
      fail('expected throw');
    } catch (e: any) {
      expect(e).toBeInstanceOf(BadRequestException);
      expect(e.getResponse()).toMatchObject({ error: { code: 'VALIDATION_FAILED' } });
    }
  });
});

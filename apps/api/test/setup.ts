process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET ?? 'test-jwt-secret-1234567890';
process.env.INTERNAL_API_SECRET =
  process.env.INTERNAL_API_SECRET ?? 'test-internal-secret-1234567890';
process.env.LOG_LEVEL = process.env.LOG_LEVEL ?? 'silent';

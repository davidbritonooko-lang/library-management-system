export function resolveCorsOrigins(
  environment = process.env.NODE_ENV,
  configuredOrigins = process.env.CORS_ORIGINS,
): string[] {
  const origins = (configuredOrigins ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (environment === 'production' && origins.length === 0) {
    throw new Error('CORS_ORIGINS must be configured in production');
  }

  return origins.length > 0 ? origins : ['http://localhost:5173'];
}

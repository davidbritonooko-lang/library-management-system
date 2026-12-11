import { resolveCorsOrigins } from './cors.config.js';

describe('resolveCorsOrigins', () => {
  it('defaults to the local Vite origin outside production', () => {
    expect(resolveCorsOrigins('development', undefined)).toEqual([
      'http://localhost:5173',
    ]);
  });

  it('parses and trims a comma-separated origin allowlist', () => {
    expect(resolveCorsOrigins('production', 'https://library.example, https://preview.example '))
      .toEqual(['https://library.example', 'https://preview.example']);
  });

  it('fails closed when production has no configured origins', () => {
    expect(() => resolveCorsOrigins('production', '')).toThrow(
      'CORS_ORIGINS must be configured in production',
    );
  });
});

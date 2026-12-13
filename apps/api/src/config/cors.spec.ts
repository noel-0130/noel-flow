import { DEFAULT_CORS_ORIGIN, parseCorsOrigins } from './cors';

describe('parseCorsOrigins', () => {
  it('falls back to the default origin when unset or blank', () => {
    expect(parseCorsOrigins(undefined)).toEqual([DEFAULT_CORS_ORIGIN]);
    expect(parseCorsOrigins('')).toEqual([DEFAULT_CORS_ORIGIN]);
    expect(parseCorsOrigins('   ')).toEqual([DEFAULT_CORS_ORIGIN]);
  });

  it('keeps a single configured origin', () => {
    expect(parseCorsOrigins('https://example.com')).toEqual([
      'https://example.com',
    ]);
  });

  it('splits a comma-separated list and trims whitespace', () => {
    expect(
      parseCorsOrigins(
        ' http://localhost:3000 , https://3000-cs-123.asia-east1.cloudshell.dev ',
      ),
    ).toEqual([
      'http://localhost:3000',
      'https://3000-cs-123.asia-east1.cloudshell.dev',
    ]);
  });

  it('drops empty entries', () => {
    expect(parseCorsOrigins('http://localhost:3000,,https://example.com,')).toEqual(
      ['http://localhost:3000', 'https://example.com'],
    );
  });
});

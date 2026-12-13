export const DEFAULT_CORS_ORIGIN = 'http://localhost:3000';

/**
 * Parses `CORS_ORIGIN` as a comma-separated list so the API can accept more
 * than one frontend origin (for example a forwarded Cloud Shell preview URL
 * alongside localhost during local development).
 */
export function parseCorsOrigins(
  raw: string | undefined = process.env.CORS_ORIGIN,
): string[] {
  const origins = (raw ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);

  return origins.length > 0 ? origins : [DEFAULT_CORS_ORIGIN];
}

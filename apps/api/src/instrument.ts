import * as Sentry from '@sentry/node';

// Imported first in `main.ts` so Sentry can instrument HTTP/Express before the
// Nest application modules load. With no DSN the SDK is a no-op.
Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? 0.2),
});

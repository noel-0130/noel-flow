import { withSentryConfig } from '@sentry/nextjs/config';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {};

// Source map upload and release creation only run when a Sentry auth token is
// present, so local/CI builds stay green without Sentry credentials.
const hasSentryAuthToken = Boolean(process.env.SENTRY_AUTH_TOKEN);

export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  silent: !hasSentryAuthToken,
  telemetry: false,
  widenClientFileUpload: hasSentryAuthToken,
  sourcemaps: {
    upload: hasSentryAuthToken,
  },
  release: {
    create: hasSentryAuthToken,
    finalize: hasSentryAuthToken,
  },
});

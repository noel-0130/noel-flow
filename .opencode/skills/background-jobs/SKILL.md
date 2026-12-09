---
name: background-jobs
description: Use when implementing BullMQ/Redis background jobs, queues, retries, or async processing in DevFlow.
---

# Background Jobs

## When to use
- Adding/changing async jobs, queue workers, scheduled/triggered processing, retries.

## Scope
- BullMQ/Redis job processing only; not for immediate synchronous request/response work.

## Instructions
1. Inspect existing queue/job patterns before adding new jobs.
2. Define clear queue names, job names, and minimal explicit payloads.
3. Keep producers and processors focused; separate from HTTP controllers.
4. Configure retries/backoff, failure handling, and idempotent/duplicate-safe processing.
5. Log/track job status without leaking sensitive data.
6. Use background jobs only when work is safely asynchronous.
7. Add tests for success/failure/retry/idempotency paths.

## Expected output
- Queue/job changes
- Retry/idempotency strategy
- Operational risks
- Verification performed

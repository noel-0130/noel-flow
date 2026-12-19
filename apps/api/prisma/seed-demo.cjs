// Explicit DevFlow demo seed. Never runs during application startup.
const { createHash, randomBytes } = require('node:crypto');

const projects = [
  ['WEB', 'Customer Portal', 'Responsive customer dashboard and account management'],
  ['API', 'Platform API', 'Reliable REST endpoints, validation, and access control'],
  ['MOB', 'Mobile Experience', 'Mobile navigation, offline states, and notifications'],
  ['OPS', 'Developer Infrastructure', 'Build pipelines, observability, and release tooling'],
  ['PAY', 'Billing and Payments', 'Subscriptions, invoices, and payment workflows'],
];
const topics = [
  'account overview', 'search results', 'team permissions', 'notification preferences',
  'activity history', 'settings navigation', 'loading indicators', 'empty states',
  'error recovery', 'pagination', 'date filters', 'audit trail', 'session expiry',
  'keyboard navigation', 'responsive layout', 'input validation', 'performance metrics',
  'export workflow', 'accessibility labels', 'retry behavior', 'onboarding checklist',
  'user preferences', 'status indicators', 'confirmation dialogs', 'integration settings',
  'usage summary', 'request tracing', 'release checklist', 'help content', 'data refresh',
];
const statuses = ['BACKLOG', 'TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'];
const priorities = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];
const types = ['STORY', 'TASK', 'BUG'];
const feedback = {
  BACKLOG: ['Added the acceptance criteria for refinement.', 'We should confirm the edge cases before scheduling this.'],
  TODO: ['Dependencies are ready; this can be picked up next.', 'Please include keyboard and small-screen checks.'],
  IN_PROGRESS: ['Implementation is underway; the main flow is working locally.', 'I checked the edge case and added reproduction details.'],
  IN_REVIEW: ['The changes are ready for review, including the failure states.', 'Reviewed the main flow. Please double-check the validation message.'],
  DONE: ['Verified the acceptance criteria and regression checks.', 'Confirmed the fix in the latest local build. Thanks!'],
};

async function main() {
  const ownerEmail = process.env.SEED_OWNER_EMAIL?.trim().toLowerCase();
  const mode = process.argv[2];
  const isNeon = mode === '--neon-demo';
  if (mode !== '--local-demo' && !isNeon) {
    throw new Error('Choose --local-demo or --neon-demo explicitly.');
  }
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('Set DATABASE_URL before running the seed.');

  const target = new URL(databaseUrl);
  if (isNeon) {
    if (!['postgres:', 'postgresql:'].includes(target.protocol) ||
        !target.hostname.endsWith('.neon.tech') ||
        !['require', 'verify-ca', 'verify-full'].includes(target.searchParams.get('sslmode'))) {
      throw new Error('Use --neon-demo with a Neon PostgreSQL URL that requires TLS.');
    }
  } else if (!['db', 'localhost', '127.0.0.1'].includes(target.hostname) ||
             target.pathname !== '/devflow') {
    throw new Error('Use --local-demo against the local devflow database only.');
  }
  if (!ownerEmail) throw new Error('Set SEED_OWNER_EMAIL to an existing app account.');

  const { PrismaClient } = require('@prisma/client');
  const bcrypt = require('bcrypt');
  const prisma = new PrismaClient({ datasourceUrl: databaseUrl });
  try {
    const owner = await prisma.user.findUnique({ where: { email: ownerEmail } });
    if (!owner) throw new Error('Owner account not found. Register in the app first.');
    const tag = createHash('sha256').update(owner.id).digest('hex').slice(0, 16);
    const workspaceId = `demo-v1-${tag}`;
    const passwordHash = await bcrypt.hash(randomBytes(32).toString('hex'), 10);
    const result = await prisma.$transaction(async (tx) => {
      // Serialize repeated/concurrent seed runs for the same owner.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${workspaceId}))`;
      if (await tx.workspace.findUnique({ where: { id: workspaceId } })) {
        return 'Demo workspace already exists; no data changed.';
      }
      const teammates = [];
      for (const name of ['alex', 'sam', 'jamie', 'taylor']) {
        teammates.push(await tx.user.create({ data: {
          id: `${workspaceId}-${name}`,
          email: `${name}.${tag}@example.com`, passwordHash,
        } }));
      }
      const people = [owner, ...teammates];
      await tx.workspace.create({ data: {
        id: workspaceId, name: 'DevFlow Demo Studio', slug: workspaceId, ownerId: owner.id,
        members: { create: people.map((person, index) => ({
          userId: person.id, role: index === 0 ? 'OWNER' : index === 1 ? 'ADMIN' : 'MEMBER',
        })) },
      } });
      const now = Date.now();
      for (const [projectIndex, [key, name, description]] of projects.entries()) {
        const projectId = `${workspaceId}-${key}`;
        await tx.project.create({ data: {
          id: projectId, workspaceId, key, name, description, issueCounter: 30,
        } });
        for (let index = 0; index < 30; index++) {
          const number = index + 1;
          const issueId = `${projectId}-${number}`;
          const status = statuses[index % statuses.length];
          const type = types[index % types.length];
          const title = `${type === 'BUG' ? 'Fix' : type === 'STORY' ? 'Deliver' : 'Improve'} ${topics[index]} for ${name}`;
          const reporter = index % 2 === 0 ? owner : teammates[projectIndex % 4];
          const assignee = index % 7 === 0 ? null : people[(index + projectIndex) % people.length];
          const createdAt = new Date(now - (35 - index) * 86400000 - projectIndex * 3600000);
          const updatedAt = new Date(createdAt.getTime() + 86400000);
          const scope = { workspaceId, projectId, issueId };
          await tx.issue.create({ data: {
            id: issueId, projectId, number, title, status, type,
            priority: priorities[(index + projectIndex) % priorities.length],
            reporterId: reporter.id, assigneeId: assignee?.id ?? null, createdAt, updatedAt,
            description: `Context: ${description}.\n\nGoal: improve ${topics[index]}.\n\nAcceptance criteria:\n- The main user flow works as expected.\n- Loading, empty, and failure states are clear.\n- Permissions and keyboard navigation are verified.`,
          } });
          await tx.activity.create({ data: {
            ...scope, actorId: reporter.id, type: 'ISSUE_CREATED', createdAt,
            metadata: { number, title },
          } });
          const notify = async (recipient, actor, kind, metadata, date, suffix) => {
            if (!recipient || recipient.id === actor.id) return;
            await tx.notification.create({ data: {
              id: `${issueId}-notif-${suffix}-${recipient.id}`, ...scope,
              userId: recipient.id, actorId: actor.id, type: kind, metadata,
              createdAt: date, readAt: index % 3 === 0 ? new Date(date.getTime() + 60000) : null,
            } });
          };
          await notify(assignee, reporter, 'ISSUE_ASSIGNED', { issueNumber: number, title }, createdAt, 'assign');
          if (status !== 'BACKLOG') {
            const actor = teammates[(index + 1) % 4];
            await tx.activity.create({ data: {
              ...scope, actorId: actor.id, type: 'ISSUE_UPDATED', createdAt: updatedAt,
              metadata: { changes: [{ field: 'status', from: 'BACKLOG', to: status }] },
            } });
            for (const recipient of new Map([reporter, assignee].filter(Boolean).map(p => [p.id, p])).values()) {
              await notify(recipient, actor, 'ISSUE_STATUS_CHANGED', { issueNumber: number, title, from: 'BACKLOG', to: status }, updatedAt, 'status');
            }
          }
          for (let commentIndex = 0; commentIndex < 2; commentIndex++) {
            const author = teammates[(index + commentIndex + projectIndex) % 4];
            const body = `${feedback[status][commentIndex]} Scope: ${topics[index]}.`;
            const date = new Date(updatedAt.getTime() + (commentIndex + 1) * 3600000);
            const commentId = `${issueId}-comment-${commentIndex}`;
            await tx.comment.create({ data: { id: commentId, issueId, authorId: author.id, body, createdAt: date, updatedAt: date } });
            await tx.activity.create({ data: {
              ...scope, actorId: author.id, type: 'COMMENT_CREATED', createdAt: date,
              metadata: { commentId, excerpt: body.slice(0, 160) },
            } });
            for (const recipient of new Map([reporter, assignee].filter(Boolean).map(p => [p.id, p])).values()) {
              await notify(recipient, author, 'COMMENT_CREATED', { commentId, excerpt: body.slice(0, 160), issueNumber: number, title }, date, `comment-${commentIndex}`);
            }
          }
        }
      }
      return 'Created demo workspace.';
    }, { maxWait: 10000, timeout: isNeon ? 600000 : 60000 });
    console.log(result);
    console.log(JSON.stringify({
      workspaceId,
      projects: await prisma.project.count({ where: { workspaceId } }),
      issues: await prisma.issue.count({ where: { project: { workspaceId } } }),
      comments: await prisma.comment.count({ where: { issue: { project: { workspaceId } } } }),
      activities: await prisma.activity.count({ where: { workspaceId } }),
      notifications: await prisma.notification.count({ where: { workspaceId } }),
      ownerUnread: await prisma.notification.count({ where: { workspaceId, userId: owner.id, readAt: null } }),
      statuses: await prisma.issue.groupBy({ by: ['status'], where: { project: { workspaceId } }, _count: true }),
    }, null, 2));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});

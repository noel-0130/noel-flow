const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const emailPrefix = process.env.E2E_EMAIL_PREFIX ?? 'e2e-';
const emailDomain = '@example.com';

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to clean up e2e users in production');
  }

  const users = await prisma.user.findMany({
    where: {
      email: { startsWith: emailPrefix, endsWith: emailDomain },
    },
    select: { id: true, email: true },
  });

  if (users.length === 0) {
    console.log('[e2e-cleanup] no e2e users found');
    return;
  }

  const ids = users.map((user) => user.id);

  // Workspaces own the required owner relation, so remove them first.
  // Projects, issues, comments, activity, notifications, and memberships cascade.
  const workspaces = await prisma.workspace.deleteMany({
    where: { ownerId: { in: ids } },
  });

  let deletedUsers = 0;
  for (const user of users) {
    try {
      await prisma.user.delete({ where: { id: user.id } });
      deletedUsers += 1;
    } catch (error) {
      console.warn(
        `[e2e-cleanup] skipped ${user.email}: ${
          error instanceof Error ? error.message : error
        }`,
      );
    }
  }

  console.log(
    `[e2e-cleanup] removed ${workspaces.count} workspace(s) and ${deletedUsers}/${users.length} user(s)`,
  );
}

main()
  .catch((error) => {
    console.error('[e2e-cleanup] failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

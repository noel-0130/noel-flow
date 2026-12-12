import { PrismaService } from "../../prisma/prisma.service";

const TABLES = [
  "Notification",
  "Activity",
  "Comment",
  "Issue",
  "Project",
  "WorkspaceMember",
  "Workspace",
  "RefreshToken",
  "User",
] as const;

export async function resetDatabase(prisma: PrismaService): Promise<void> {
  const tables = TABLES.map((table) => `"${table}"`).join(", ");
  await prisma.$executeRawUnsafe(
    `TRUNCATE TABLE ${tables} RESTART IDENTITY CASCADE`,
  );
}

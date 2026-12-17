import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

const apiBase = 'http://127.0.0.1:3101';
const suffix = Date.now();
const password = 'Password123!';
const userA = { email: `e2e-owner-${suffix}@example.com`, password };
const userB = { email: `e2e-member-${suffix}@example.com`, password };

async function register(request: APIRequestContext, email: string) {
  const res = await request.post(`${apiBase}/auth/register`, {
    data: { email, password },
  });
  expect(res.status()).toBe(201);
  return (await res.json()) as {
    accessToken: string;
    refreshToken: string;
    user: { id: string; email: string };
  };
}

async function loginUI(page: Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/workspaces/);
}

async function openNotifications(page: Page) {
  const menu = page.getByRole('button', { name: 'Refresh' });
  if (await menu.isVisible().catch(() => false)) return;
  await page.getByRole('button', { name: /Notifications/ }).click();
  await expect(menu).toBeVisible();
}

test('core collaboration flow including in-app notifications', async ({ browser, request }) => {
  const owner = await register(request, userA.email);
  const member = await register(request, userB.email);

  const ownerContext = await browser.newContext();
  const memberContext = await browser.newContext();
  const ownerPage = await ownerContext.newPage();
  const memberPage = await memberContext.newPage();

  let workspaceId: string | undefined;

  try {
    await loginUI(ownerPage, owner.user.email);
    await loginUI(memberPage, member.user.email);

    await ownerPage.getByRole('button', { name: 'New workspace' }).click();
    await ownerPage.getByLabel('Workspace name').fill(`E2E WS ${suffix}`);
    await ownerPage.getByRole('button', { name: 'Create workspace' }).click();
    await expect(ownerPage.getByRole('heading', { name: `E2E WS ${suffix}` })).toBeVisible();
    workspaceId = ownerPage.url().split('/workspaces/')[1]?.split(/[/?#]/)[0];

    await ownerPage.getByRole('button', { name: 'New project' }).click();
    await ownerPage.getByLabel('Name', { exact: true }).fill('Notifications Project');
    await ownerPage.getByLabel('Key').fill(`E${String(suffix).slice(-4)}`);
    await ownerPage.getByRole('button', { name: 'Create project' }).click();
    await expect(ownerPage.getByRole('main').getByText('Notifications Project')).toBeVisible();

    await ownerPage.getByRole('main').getByRole('link', { name: 'Members' }).click();
    await ownerPage.getByLabel('Email').fill(member.user.email);
    await ownerPage.getByRole('button', { name: 'Add member' }).click();
    await expect(ownerPage.getByText(member.user.email)).toBeVisible();

    await ownerPage.getByRole('link', { name: 'Back to workspace' }).click();
    await ownerPage.getByRole('link', { name: 'Issues' }).click();
    await expect(ownerPage.getByRole('heading', { name: /Notifications Project/ })).toBeVisible();

    await ownerPage.getByRole('button', { name: 'New issue' }).click();
    const createDialog = ownerPage.getByRole('dialog', { name: 'New issue' });
    await createDialog.getByLabel('Title', { exact: true }).fill('Notify assignee');
    const description = createDialog.getByRole('textbox', { name: 'Description' });
    await description.fill('Launch plan');
    await createDialog.getByRole('combobox', { name: 'Paragraph style' }).selectOption('2');
    await createDialog.getByRole('combobox', { name: 'Text alignment' }).selectOption('center');
    await createDialog.locator('#create-assignee').selectOption(member.user.id);
    await createDialog.getByRole('button', { name: 'Create issue' }).click();
    await expect(ownerPage.getByRole('main').getByRole('link', { name: /Notify assignee/ })).toBeVisible();

    // Member sees assignment notification
    await openNotifications(memberPage);
    await expect(async () => {
      await memberPage.getByRole('button', { name: 'Refresh' }).click();
      await expect(memberPage.getByText(/assigned you to .*Notify assignee/)).toBeVisible();
    }).toPass({ timeout: 15_000 });
    // Member opens the assignment notification and comments on the issue.
    await memberPage.getByRole('link', { name: /assigned you to .*Notify assignee/ }).click();
    await expect(memberPage).toHaveURL(/\/issues\/[^/?]+$/);
    const memberIssue = memberPage.getByRole('article', { name: 'Notify assignee' });
    await memberIssue.getByPlaceholder('Write a comment...').fill('Comment from member');
    await memberIssue.getByRole('button', { name: 'Comment', exact: true }).click();
    await expect(
      memberIssue.getByRole('paragraph').filter({ hasText: /^Comment from member$/ }),
    ).toBeVisible();

    // Owner sees comment notification
    await openNotifications(ownerPage);
    await expect(async () => {
      await ownerPage.getByRole('button', { name: 'Refresh' }).click();
      await expect(ownerPage.getByText(/commented on .*Notify assignee/)).toBeVisible();
    }).toPass({ timeout: 15_000 });
    await ownerPage.getByRole('button', { name: 'Notifications', exact: true }).click();
    await expect(ownerPage.getByRole('button', { name: 'Refresh' })).toBeHidden();

    // Owner previews the issue from the list, opens it, and changes status.
    const ticketLink = ownerPage.getByRole('main').getByRole('link', { name: /Notify assignee/ });
    await ticketLink.hover();
    const preview = ownerPage.getByRole('tooltip');
    await expect(preview).toContainText('Backlog');
    await ownerPage.keyboard.press('Escape');
    await expect(preview).toBeHidden();
    await ticketLink.click();
    await expect(ownerPage).toHaveURL(/\/issues\/[^/?]+$/);
    const ownerIssue = ownerPage.getByRole('article', { name: 'Notify assignee' });
    await ownerPage.reload();
    const descriptionSection = ownerIssue.getByRole('region', { name: 'Issue description' });
    const descriptionEditor = descriptionSection.getByRole('textbox', { name: 'Description' });
    await expect(descriptionEditor).toBeHidden();
    await expect(descriptionSection.getByRole('heading', { name: 'Launch plan', level: 2 })).toHaveCSS('text-align', 'center');
    await descriptionSection.getByRole('button', { name: 'Edit description' }).click();
    await descriptionEditor.fill('Discard this draft');
    await descriptionSection.getByRole('button', { name: 'Cancel' }).click();
    await expect(descriptionEditor).toBeHidden();
    await expect(descriptionSection.getByText('Launch plan', { exact: true })).toBeVisible();

    await descriptionSection.getByRole('button', { name: 'Edit description' }).click();
    await descriptionEditor.fill('Review checklist');
    await descriptionSection.getByRole('button', { name: 'Quote' }).click();
    await descriptionSection.getByRole('button', { name: 'Save description' }).click();
    await expect(descriptionEditor).toBeHidden();
    await ownerPage.reload();
    await expect(descriptionSection.locator('blockquote')).toContainText('Review checklist');
    await ownerIssue.locator('#edit-status').selectOption('IN_PROGRESS');
    await ownerIssue.getByRole('button', { name: 'Save changes' }).click();
    await expect(ownerIssue.getByRole('status')).toHaveText('Changes saved.');
    await ownerPage.getByRole('link', { name: 'Back to project' }).click();
    await expect(
      ownerPage
        .getByRole('main')
        .getByRole('link', { name: /Notify assignee/ })
        .getByText('In progress', { exact: true }),
    ).toBeVisible();

    await openNotifications(memberPage);
    await expect(async () => {
      await memberPage.getByRole('button', { name: 'Refresh' }).click();
      await expect(memberPage.getByText(/changed .*Notify assignee/)).toBeVisible();
    }).toPass({ timeout: 15_000 });

    // Mark all read (owner)
    await openNotifications(ownerPage);
    await ownerPage.getByRole('button', { name: 'Refresh' }).click();
    const markAll = ownerPage.getByRole('button', { name: 'Mark all read' });
    if (await markAll.isVisible()) {
      await markAll.click();
      await expect(ownerPage.getByRole('button', { name: 'Notifications', exact: true })).toBeVisible();
    }
  } finally {
    await ownerContext.close();
    await memberContext.close();
    if (workspaceId) {
      await request.delete(`${apiBase}/workspaces/${workspaceId}`, {
        headers: { Authorization: `Bearer ${owner.accessToken}` },
      }).catch(() => {});
    }
  }
});

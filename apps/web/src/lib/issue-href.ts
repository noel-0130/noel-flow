export function issueHref(
  workspaceId: string,
  projectId: string,
  issueId: string,
): string {
  return `/workspaces/${encodeURIComponent(workspaceId)}/projects/${encodeURIComponent(projectId)}/issues/${encodeURIComponent(issueId)}`;
}

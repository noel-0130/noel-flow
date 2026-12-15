import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { projectsApi, workspacesApi } from "@/lib/api";
import type { Project, WorkspaceListItem } from "@/lib/types";

export function useNavigation(path: string) {
  const [, , workspaceId, section, projectId] = path.split("/");
  const [revision, refresh] = useState(0);
  const retry = () => refresh((n) => n + 1);
  const key = [workspaceId, revision].join(":");
  const [data, setData] = useState<{
    key: string;
    workspaces: WorkspaceListItem[];
    projects: Project[];
    failed: boolean;
  }>();

  useEffect(() => {
    let active = true;
    function invalidate() { refresh((n) => n + 1); }
    window.addEventListener("devflow:navigation", invalidate);
    Promise.allSettled([
      workspacesApi.list(),
      workspaceId ? projectsApi.list(workspaceId) : Promise.resolve([]),
    ]).then(([spaces, projects]) => {
      if (active) setData({
        key,
        workspaces: spaces.status === "fulfilled" ? spaces.value : [],
        projects: projects.status === "fulfilled" ? projects.value : [],
        failed: spaces.status === "rejected" || projects.status === "rejected",
      });
    });
    return () => {
      active = false;
      window.removeEventListener("devflow:navigation", invalidate);
    };
  }, [key, workspaceId]);

  const current = data?.key === key ? data : undefined;
  const workspace = current?.workspaces.find((w) => w.id === workspaceId);
  const project = current?.projects.find((p) => p.id === projectId);
  return { path, workspaceId, section, current, workspace, project, retry };
}

type Navigation = ReturnType<typeof useNavigation>;

export function Breadcrumbs({ nav }: { nav: Navigation }) {
  const { workspaceId, section, workspace, project } = nav;
  return (
    <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-sm">
      {workspaceId && (
        <Link href="/workspaces" className="hidden text-zinc-500 hover:text-indigo-700 xl:block">Workspaces</Link>
      )}
      {workspaceId && <span aria-hidden className="hidden text-zinc-300 xl:block">/</span>}
      {section && (
        <Link className="hidden truncate text-zinc-500 hover:text-indigo-700 md:block" href={`/workspaces/${workspaceId}`}>
          {workspace?.name ?? "Workspace"}
        </Link>
      )}
      {section && <span aria-hidden className="hidden text-zinc-300 md:block">/</span>}
      <span aria-current="page" className="truncate font-semibold">
        {section === "members" ? "Members" : section === "projects" ? project?.name ?? "Project" : workspaceId ? workspace?.name ?? "Workspace" : "Workspaces"}
      </span>
    </nav>
  );
}

export function WorkspaceNavigation({ nav, close }: { nav: Navigation; close: () => void }) {
  const router = useRouter();
  const { workspaceId, path, current, retry } = nav;
  const root = `/workspaces/${workspaceId}`;
  const links: [string, string, string][] = [
    ["/workspaces", "All workspaces", "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z"],
  ];
  if (workspaceId) {
    links.push(
      [root, "Projects", "M3 6h7l2 2h9v12H3z M3 11h18"],
      [root + "/members", "Members", "M15 20v-2a6 6 0 0 0-12 0v2 M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M17 4a3 3 0 0 1 0 6 M17 13q5 1 4 7"],
    );
  }
  return (
    <nav aria-label="Workspace navigation" className="flex h-full flex-col gap-1 overflow-y-auto p-3 text-sm">
      <Link href="/workspaces" onClick={close} className="mb-4 flex items-center gap-2.5 px-2 py-2 text-lg font-bold tracking-tight">
        <svg aria-hidden viewBox="0 0 32 32" className="size-8 rounded-lg bg-indigo-600 text-white">
          <path fill="currentColor" d="M6 8h13l-4 5H6zm0 8h8l-4 5H6zm12-1h9l-8 10h-9z"/>
        </svg>
        DevFlow
      </Link>
      <select aria-label="Switch workspace" value={nav.workspace?.id ?? ""}
        className="mb-4 w-full truncate rounded-lg border border-zinc-200 bg-white p-2 font-medium shadow-xs"
        onChange={(event) => {
          close();
          router.push(event.target.value ? "/workspaces/" + event.target.value : "/workspaces");
        }}>
        <option value="">{current ? "Choose workspace" : "Loading…"}</option>
        {current?.workspaces.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
      </select>
      {links.map(([href, name, icon]) => (
        <Link key={href} href={href} onClick={close} className="sidebar-link" aria-current={path === href ? "page" : undefined}>
          <svg aria-hidden viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"><path d={icon}/></svg>
          {name}
        </Link>
      ))}
      {workspaceId && (
        <>
          <p className="mt-5 border-t border-zinc-200 px-3 pt-5 pb-2 text-xs font-semibold tracking-wider text-zinc-500 uppercase">Projects</p>
          {current?.projects.map((p) => {
            const href = root + "/projects/" + p.id;
            return (
              <Link key={p.id} href={href} title={p.name} className="sidebar-link" onClick={close} aria-current={path === href ? "page" : undefined}>
                <span className="max-w-14 shrink-0 truncate rounded border border-current/15 bg-white px-1 font-mono text-[10px]">{p.key}</span>
                <span className="truncate">{p.name}</span>
              </Link>
            );
          })}
          {current && !current.failed && !current.projects.length && <p className="px-3 text-zinc-500">No projects yet</p>}
        </>
      )}
      {current?.failed && <div className="p-3 text-xs" role="alert">Some links are unavailable.
        <button type="button" className="mt-2 block text-indigo-700 underline" onClick={retry}>Retry navigation</button>
      </div>}
    </nav>
  );
}

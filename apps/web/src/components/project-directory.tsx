import Link from "next/link";
import { useState } from "react";
import type { ProjectSummary } from "@/lib/types";
import { formatDate } from "@/lib/format";
import { Button, EmptyState } from "./ui";
import { Icon, Initials, Search } from "./directory";

type Props = {
  projects: ProjectSummary[];
  onCreate: () => void;
  onEdit: (project: ProjectSummary) => void;
  onDelete?: (project: ProjectSummary) => void;
};

export function ProjectDirectory({
  projects,
  onCreate,
  onEdit,
  onDelete,
}: Props) {
  const [query, setQuery] = useState("");
  const [list, setList] = useState(false);
  const matches = projects.filter((p) =>
    [p.name, p.key].some((text) =>
      text.toLowerCase().includes(query.trim().toLowerCase()),
    ),
  );

  return (
    <section aria-label="Projects" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
          Projects{" "}
          <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-xs text-zinc-600">
            {projects.length}
          </span>
        </h2>
        <Button
          onClick={() => {
            setQuery("");
            onCreate();
          }}
        >
          <Icon name="plus" /> New project
        </Button>
      </div>
      <div className="flex items-center justify-between gap-3">
        <Search label="Search projects" value={query} change={setQuery} />
        <div className="flex rounded-lg border border-zinc-200 bg-zinc-50 p-1">
          {(["grid", "list"] as const).map((view) => (
            <button
              key={view}
              aria-label={view === "grid" ? "Grid view" : "List view"}
              aria-pressed={list === (view === "list")}
              onClick={() => setList(view === "list")}
              className="rounded-md px-2.5 py-1.5 text-zinc-500 hover:text-indigo-700 aria-pressed:bg-white aria-pressed:text-indigo-700 aria-pressed:shadow-sm"
            >
              <Icon name={view} />
            </button>
          ))}
        </div>
      </div>
      {!projects.length ? (
        <EmptyState
          title="No projects yet"
          description="Choose New project to start tracking issues."
        />
      ) : !matches.length ? (
        <EmptyState
          title="No matching projects"
          action={
            <Button variant="secondary" onClick={() => setQuery("")}>
              Clear search
            </Button>
          }
        />
      ) : (
        <ul
          className={
            list
              ? "divide-y divide-zinc-200 rounded-xl border border-zinc-200"
              : "grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
          }
        >
          {matches.map((project) => {
            const {
              id,
              key,
              name,
              description,
              issueCount,
              completedIssueCount,
            } = project;
            const percent = issueCount
              ? Math.round((100 * completedIssueCount) / issueCount)
              : 0;
            const href = `/workspaces/${project.workspaceId}/projects/${id}`;
            return (
              <li
                key={id}
                className={
                  list
                    ? "relative flex flex-col gap-4 p-4 hover:bg-zinc-50 md:flex-row md:items-center md:pr-14"
                    : "relative flex min-w-0 flex-col gap-5 rounded-xl border border-zinc-200 p-5 transition hover:border-indigo-300 hover:shadow-sm"
                }
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-3 pr-8">
                    <Initials name={name} />
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-medium tracking-wide text-zinc-500">
                        {key}
                      </p>
                      <h3 className="truncate font-semibold tracking-tight">
                        <Link
                          href={href}
                          title={name}
                          className="hover:text-indigo-700"
                        >
                          {name}
                        </Link>
                      </h3>
                    </div>
                  </div>
                  <p
                    className={
                      list
                        ? "mt-2 truncate text-sm text-zinc-500"
                        : "mt-3 line-clamp-2 min-h-10 text-sm break-words text-zinc-500"
                    }
                  >
                    {description || "No description"}
                  </p>
                </div>
                <details
                  className="absolute top-4 right-3"
                  onBlur={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget))
                      e.currentTarget.open = false;
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      e.currentTarget.open = false;
                      e.currentTarget.querySelector("summary")?.focus();
                    }
                  }}
                >
                  <summary
                    aria-label={`Actions for ${name}`}
                    className="flex size-8 cursor-pointer list-none items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100"
                  >
                    <svg
                      aria-hidden
                      viewBox="0 0 24 24"
                      className="size-5 fill-current"
                    >
                      {[5, 12, 19].map((x) => (
                        <circle key={x} cx={x} cy="12" r="2" />
                      ))}
                    </svg>
                  </summary>
                  <div className="absolute right-0 z-10 grid w-36 rounded-lg border border-zinc-200 bg-white p-1 text-sm shadow-lg">
                    <button
                      className="rounded px-3 py-2 text-left hover:bg-zinc-50"
                      onClick={(e) => {
                        e.currentTarget
                          .closest("details")
                          ?.removeAttribute("open");
                        onEdit(project);
                      }}
                    >
                      Edit project
                    </button>
                    {onDelete && (
                      <button
                        className="rounded px-3 py-2 text-left text-red-700 hover:bg-red-50"
                        onClick={(e) => {
                          e.currentTarget
                            .closest("details")
                            ?.removeAttribute("open");
                          onDelete(project);
                        }}
                      >
                        Delete project
                      </button>
                    )}
                  </div>
                </details>
                <div className={list ? "md:w-48" : ""}>
                  <div className="mb-2 flex justify-between gap-2 text-xs font-medium text-zinc-600">
                    <span>
                      {issueCount
                        ? `${completedIssueCount} of ${issueCount} issues done`
                        : "No issues yet"}
                    </span>
                    <span>{percent}%</span>
                  </div>
                  <progress
                    aria-label={`${name} completion`}
                    value={percent}
                    max={100}
                    className="block h-1.5 w-full overflow-hidden rounded-full accent-indigo-600 [&::-webkit-progress-bar]:bg-zinc-100 [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-indigo-600"
                  />
                </div>
                <div
                  className={
                    list
                      ? "flex justify-end"
                      : "flex items-center justify-between border-t border-zinc-100 pt-3"
                  }
                >
                  {!list && (
                    <span className="text-xs text-zinc-500">
                      Created {formatDate(project.createdAt)}
                    </span>
                  )}
                  <Link
                    href={href}
                    className="inline-flex items-center gap-1 text-sm font-medium text-indigo-700 hover:underline"
                  >
                    Issues <Icon name="arrow" />
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

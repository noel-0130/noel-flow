"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Badge } from "@/components/ui";
import {
  issuePriorityLabels,
  issuePriorityTones,
  issueStatusLabels,
  issueStatusTones,
} from "@/lib/issues";
import type { Issue } from "@/lib/types";

type Position = { left: number; top: number; above: boolean };

export function IssuePreviewLink({
  href,
  issue,
  className,
  draggable,
  children,
}: {
  href: string;
  issue: Issue;
  className: string;
  draggable?: boolean;
  children: ReactNode;
}) {
  const previewId = useId();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [position, setPosition] = useState<Position | null>(null);

  function closePreview() {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
    setPosition(null);
  }

  function openPreview(link: HTMLAnchorElement) {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      const bounds = link.getBoundingClientRect();
      const above =
        window.innerHeight - bounds.bottom < 128 && bounds.top >= 128;
      setPosition({
        left: Math.max(8, Math.min(bounds.left, window.innerWidth - 264)),
        top: above ? bounds.top - 6 : bounds.bottom + 6,
        above,
      });
    }, 200);
  }

  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );

  useEffect(() => {
    if (!position) return;
    function dismiss(event: Event) {
      if (event instanceof KeyboardEvent && event.key !== "Escape") return;
      if (timer.current !== null) clearTimeout(timer.current);
      timer.current = null;
      setPosition(null);
    }

    window.addEventListener("keydown", dismiss);
    window.addEventListener("resize", dismiss);
    window.addEventListener("scroll", dismiss, true);
    return () => {
      window.removeEventListener("keydown", dismiss);
      window.removeEventListener("resize", dismiss);
      window.removeEventListener("scroll", dismiss, true);
    };
  }, [position]);

  return (
    <>
      <Link
        href={href}
        className={className}
        draggable={draggable}
        aria-describedby={position ? previewId : undefined}
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse") openPreview(event.currentTarget);
        }}
        onPointerLeave={closePreview}
        onFocus={(event) => {
          if (event.currentTarget.matches(":focus-visible"))
            openPreview(event.currentTarget);
        }}
        onBlur={closePreview}
        onClick={closePreview}
        onDragStart={closePreview}
      >
        {children}
      </Link>
      {position
        ? createPortal(
            <div
              id={previewId}
              role="tooltip"
              className="pointer-events-none fixed z-50 w-64 max-w-[calc(100vw-1rem)] space-y-2 rounded-xl border border-zinc-200 bg-white p-3 shadow-lg"
              style={{
                left: position.left,
                top: position.top,
                transform: position.above ? "translateY(-100%)" : undefined,
              }}
            >
              <p className="truncate text-sm font-semibold text-zinc-900">
                {issue.title}
              </p>
              <div className="flex flex-wrap gap-1.5">
                <Badge tone={issueStatusTones[issue.status]}>
                  {issueStatusLabels[issue.status]}
                </Badge>
                <Badge tone={issuePriorityTones[issue.priority]}>
                  {issuePriorityLabels[issue.priority]}
                </Badge>
              </div>
              <p className="truncate text-xs text-zinc-500">
                {issue.assignee?.email ?? "Unassigned"}
              </p>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

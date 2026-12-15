import { Input } from "./ui";

const colors = [
  "bg-indigo-100 text-indigo-800",
  "bg-teal-100 text-teal-800",
  "bg-amber-100 text-amber-900",
  "bg-violet-100 text-violet-800",
  "bg-sky-100 text-sky-800",
  "bg-rose-100 text-rose-800",
];

export function Initials({ name }: { name: string }) {
  const color = Array.from(name).reduce(
    (n, c) => ((n * 31) % colors.length) + c.charCodeAt(0),
    0,
  );
  const letters = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("");
  return (
    <span
      aria-hidden
      className={`grid size-11 shrink-0 place-items-center rounded-xl text-sm font-bold ${colors[color % colors.length]}`}
    >
      {letters.toUpperCase()}
    </span>
  );
}

const paths = {
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6",
  members:
    "M15 20v-2a6 6 0 0 0-12 0v2 M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M17 4a3 3 0 0 1 0 6 M17 13q5 1 4 7",
  projects: "M3 6h7l2 2h9v12H3z M3 11h18",
  grid: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  list: "M4 5h1m4 0h11M4 12h1m4 0h11M4 19h1m4 0h11",
  plus: "M12 4v16M4 12h16",
  arrow: "M5 12h14m-6-6 6 6-6 6",
};

export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      aria-hidden
      className="size-4 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}

export function Search({
  label,
  value,
  change,
}: {
  label: string;
  value: string;
  change: (value: string) => void;
}) {
  return (
    <div className="relative min-w-0 flex-1 sm:max-w-sm">
      <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-zinc-500">
        <Icon name="search" />
      </span>
      <Input
        type="search"
        aria-label={label}
        placeholder={label}
        className="pl-9!"
        value={value}
        onChange={(e) => change(e.target.value)}
      />
    </div>
  );
}

export function DirectoryLoading({ label }: { label: string }) {
  return (
    <div role="status" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <span className="sr-only">{label}</span>
      {[1, 2, 3].map((n) => (
        <div
          key={n}
          className="h-44 rounded-xl bg-zinc-100 motion-safe:animate-pulse"
        />
      ))}
    </div>
  );
}

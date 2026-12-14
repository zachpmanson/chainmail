import { useMutationState } from "@tanstack/react-query";
import { writeLabel } from "../../lib/api/writeIntent";

/** Lives with the toast host, even if the initiating row or page has gone away. */
export default function WriteStatus() {
  const pending = useMutationState({
    filters: { status: "pending" },
    select: (mutation) => `${writeLabel(mutation)}${mutation.state.isPaused ? " (queued)" : "…"}`,
  });
  const counts = new Map<string, number>();
  for (const label of pending) counts.set(label, (counts.get(label) ?? 0) + 1);
  return (
    <div role="status" aria-atomic="true" className="flex flex-col items-end gap-1 empty:hidden">
      {[...counts].map(([label, count]) => (
        <span
          key={label}
          className="rounded-md border border-line bg-card px-3 py-2 text-xs text-fg shadow-sm motion-safe:transition-opacity motion-safe:delay-100 motion-safe:starting:opacity-0"
        >
          {label}
          {count > 1 ? ` × ${count}` : ""}
        </span>
      ))}
    </div>
  );
}

import type { ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Dialog from "@radix-ui/react-dialog";
import { AlertCircle, Database, LoaderCircle, X } from "lucide-react";
import { toast } from "sonner";
import { api, type Entity, type Page } from "../services/api";
import { Button } from "./ui/button";
export const text = (value: unknown) =>
  value === null || value === undefined
    ? "Not available"
    : typeof value === "object"
      ? JSON.stringify(value)
      : String(value);
export const date = (value?: string | null) =>
  value ? new Date(value).toLocaleString() : "Not available";
export function Badge({ value }: { value?: string }) {
  return (
    <span
      className={`badge ${["completed", "validated", "available", "passed"].includes(value || "") ? "success" : ["failed", "unsupported"].includes(value || "") ? "danger" : ""}`}
    >
      {value?.replaceAll("_", " ") || "unavailable"}
    </span>
  );
}
export function Panel({
  title,
  description,
  children,
  action,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="panel">
      <header>
        <div>
          <h2>{title}</h2>
          {description && <p>{description}</p>}
        </div>
        {action}
      </header>
      <div className="panel-body">{children}</div>
    </section>
  );
}
export function Empty({ message = "No records yet." }: { message?: string }) {
  return (
    <div className="empty">
      <Database size={28} />
      <strong>{message}</strong>
      <span>Data will appear when it is available in this workspace.</span>
    </div>
  );
}
export function ErrorBox({
  error,
  retry,
}: {
  error: unknown;
  retry?: () => void;
}) {
  return (
    <div className="notice error" role="alert">
      <AlertCircle size={18} />
      <div>
        {error instanceof Error ? error.message : text(error)}{" "}
        {retry && (
          <Button variant="outline" onClick={retry}>
            Try again
          </Button>
        )}
      </div>
    </div>
  );
}
export function Remote<T = unknown>({
  path,
  children,
  refresh = false,
}: {
  path: string;
  children: (data: T) => ReactNode;
  refresh?: boolean;
}) {
  const q = useQuery({
    queryKey: [path],
    queryFn: () => api<T>(path),
    refetchInterval: refresh ? 10000 : false,
  });
  if (q.isPending)
    return (
      <div className="loading" role="status">
        <LoaderCircle className="spin" /> Loading workspace data...
      </div>
    );
  if (q.isError && q.data === undefined)
    return <ErrorBox error={q.error} retry={() => q.refetch()} />;
  return (
    <>
      {q.isError && <ErrorBox error={q.error} retry={() => q.refetch()} />}
      {q.data !== undefined && children(q.data)}
    </>
  );
}
export function Json({ value }: { value: unknown }) {
  return <pre className="json">{JSON.stringify(value, null, 2)}</pre>;
}
export function Table<T extends Entity>({
  rows,
  columns,
}: {
  rows: T[];
  columns: { label: string; render: (row: T) => ReactNode }[];
}) {
  return rows.length ? (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.label}>{c.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id || i}>
              {columns.map((c) => (
                <td key={c.label}>{c.render(r)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <Empty />
  );
}
export function Paged<T extends Entity>({
  path,
  columns,
  children,
}: {
  path: string;
  columns?: { label: string; render: (r: T) => ReactNode }[];
  children?: (rows: T[]) => ReactNode;
}) {
  const [offset, setOffset] = useState(0);
  useEffect(() => setOffset(0), [path]);
  return (
    <Remote<Page<T>>
      path={`${path}${path.includes("?") ? "&" : "?"}limit=50&offset=${offset}`}
    >
      {(data) => (
        <>
          {children ? (
            children(data.items)
          ) : (
            <Table rows={data.items} columns={columns || []} />
          )}
          <div className="pagination">
            <Button
              variant="outline"
              disabled={!offset}
              onClick={() => setOffset(offset - 50)}
            >
              Previous
            </Button>
            <span>Page {offset / 50 + 1}</span>
            <span>
              {data.items.length
                ? `Showing ${offset + 1}–${offset + data.items.length}`
                : "No records"}
            </span>
            <Button
              variant="outline"
              disabled={!data.has_more}
              onClick={() => setOffset(offset + 50)}
            >
              Next
            </Button>
          </div>
        </>
      )}
    </Remote>
  );
}
import { useEffect, useState } from "react";
export function Modal({
  title,
  trigger,
  children,
}: {
  title: string;
  trigger: ReactNode;
  children: ReactNode;
}) {
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog">
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Description className="muted">
            Changes are saved to your evaluation workspace.
          </Dialog.Description>
          <Dialog.Close className="dialog-close" aria-label="Close">
            <X />
          </Dialog.Close>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function Action({
  label,
  run,
  confirm = false,
  disabled = false,
}: {
  label: string;
  run: () => Promise<unknown>;
  confirm?: boolean;
  disabled?: boolean;
}) {
  const cache = useQueryClient();
  const m = useMutation({
    mutationFn: run,
    onSuccess: () => {
      toast.success(`${label} completed`);
      cache.invalidateQueries();
    },
    onError: (e) => toast.error(e.message),
  });
  return (
    <Button
      variant="outline"
      disabled={m.isPending || disabled}
      onClick={() => {
        if (
          !confirm ||
          window.confirm(`${label}? This changes workspace state.`)
        )
          m.mutate();
      }}
    >
      {m.isPending ? "Working..." : label}
    </Button>
  );
}

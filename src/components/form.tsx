import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { EndpointResponse } from "../services/types";
import { api } from "../services/api";
import { Button } from "./ui/button";
import { ErrorBox } from "./shared";
export type Field = {
  name: string;
  label: string;
  type?: string;
  value?: string | number | boolean;
  required?: boolean;
  options?: string[];
  hint?: string;
};
export function Form({
  fields,
  path,
  method = "POST",
  onSuccess,
  transform,
}: {
  fields: Field[];
  path: string;
  method?: string;
  onSuccess?: (data: EndpointResponse) => void;
  transform?: (data: Record<string, unknown>) => unknown;
}) {
  const schema = z.object(
    Object.fromEntries(
      fields.map((f) => [
        f.name,
        f.type === "checkbox"
          ? z.boolean()
          : f.type === "number"
            ? z.coerce.number().min(0)
            : f.required
              ? z.string().min(1, `${f.label} is required`)
              : z.string(),
      ]),
    ),
  );
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: Object.fromEntries(
      fields.map((f) => [
        f.name,
        f.value ?? (f.type === "checkbox" ? false : ""),
      ]),
    ),
  });
  const cache = useQueryClient();
  const mutation = useMutation({
    mutationFn: (values: Record<string, unknown>) =>
      api(path, {
        method,
        body: JSON.stringify(transform ? transform(values) : values),
      }),
    onSuccess: (data) => {
      toast.success("Saved successfully");
      cache.invalidateQueries();
      onSuccess?.(data);
    },
    onError: (e) => toast.error(e.message),
  });
  return (
    <form
      className="form"
      onSubmit={form.handleSubmit((v) => mutation.mutate(v))}
    >
      {fields.map((f) => (
        <label key={f.name} className={f.type === "checkbox" ? "check" : ""}>
          {f.type !== "checkbox" && (
            <span>
              {f.label}
              {f.required ? " *" : ""}
            </span>
          )}
          {f.options ? (
            <select {...form.register(f.name)}>
              {f.options.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          ) : f.type === "textarea" ? (
            <textarea rows={5} {...form.register(f.name)} />
          ) : (
            <input type={f.type || "text"} {...form.register(f.name)} />
          )}{" "}
          {f.type === "checkbox" && f.label}
          {f.hint && <small>{f.hint}</small>}
          {form.formState.errors[f.name] && (
            <small role="alert" className="error-text">
              {String(form.formState.errors[f.name]?.message)}
            </small>
          )}
        </label>
      ))}
      {mutation.isError && <ErrorBox error={mutation.error} />}
      <Button type="submit" disabled={mutation.isPending}>
        {mutation.isPending ? "Saving..." : "Save"}
      </Button>
    </form>
  );
}
export function LoginForm({
  onLogin,
}: {
  onLogin: (email: string, password: string) => Promise<void>;
}) {
  const { register, handleSubmit } = useForm<{
    email: string;
    password: string;
  }>();
  const mutation = useMutation({
    mutationFn: (v: { email: string; password: string }) =>
      onLogin(v.email, v.password),
  });
  return (
    <form className="form" onSubmit={handleSubmit((v) => mutation.mutate(v))}>
      <label>
        Email
        <input
          required
          type="email"
          autoComplete="username"
          {...register("email")}
        />
      </label>
      <label>
        Password
        <input
          required
          type="password"
          autoComplete="current-password"
          {...register("password")}
        />
      </label>
      {mutation.isError && <ErrorBox error={mutation.error} />}
      <Button disabled={mutation.isPending}>
        {mutation.isPending ? "Signing in..." : "Sign in"}
      </Button>
    </form>
  );
}

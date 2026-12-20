export function FrameworkProvenance({ framework }: { framework: unknown }) {
  if (
    !framework ||
    typeof framework !== "object" ||
    Array.isArray(framework) ||
    !("name" in framework) ||
    typeof framework.name !== "string" ||
    !framework.name.trim()
  )
    return null;
  return (
    <div className="framework-provenance" aria-label="Evaluation framework">
      <span>
        Framework: <strong>{framework.name}</strong>
      </span>
      {"version" in framework &&
        typeof framework.version === "string" &&
        framework.version && <span>Version: {framework.version}</span>}
      {"variant" in framework &&
        typeof framework.variant === "string" &&
        framework.variant && (
          <span>
            Variant: <code>{framework.variant}</code>
          </span>
        )}
    </div>
  );
}

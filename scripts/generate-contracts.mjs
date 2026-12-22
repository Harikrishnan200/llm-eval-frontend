import fs from "node:fs";
let document;
if (process.env.OPENAPI_FILE) {
  document = JSON.parse(fs.readFileSync(process.env.OPENAPI_FILE, "utf8"));
} else {
  const response = await fetch("http://localhost:8000/openapi.json");
  if (!response.ok) throw new Error("Backend OpenAPI unavailable");
  document = await response.json();
}
function type(schema = {}) {
  if (schema.$ref) return schema.$ref.split("/").at(-1);
  if (schema.enum) return schema.enum.map((v) => JSON.stringify(v)).join(" | ");
  if (schema.anyOf) return schema.anyOf.map(type).join(" | ");
  if (schema.type === "array") return "(" + type(schema.items) + ")[]";
  if (schema.type === "object") {
    if (schema.properties)
      return (
        "{" +
        Object.entries(schema.properties)
          .map(
            ([name, value]) =>
              JSON.stringify(name) +
              (schema.required?.includes(name) ? "" : "?") +
              ":" +
              type(value),
          )
          .join(";") +
        "}"
      );
    return (
      "Record<string," +
      type(
        typeof schema.additionalProperties === "object"
          ? schema.additionalProperties
          : {},
      ) +
      ">"
    );
  }
  return (
    {
      string: "string",
      integer: "number",
      number: "number",
      boolean: "boolean",
      null: "null",
    }[schema.type] || "unknown"
  );
}
fs.writeFileSync(
  "src/services/openapi.json",
  JSON.stringify(document, null, 2),
);
fs.writeFileSync(
  "src/services/contracts.ts",
  "// Generated from backend OpenAPI; flexible JSON remains unknown.\n" +
    Object.entries(document.components.schemas)
      .map(
        ([name, schema]) => "export type " + name + " = " + type(schema) + ";",
      )
      .join("\n"),
);

import { FrameworkCatalog } from "../components/framework-catalog";
import { Heading } from "../components/sections";
export function Suites() {
  return (
    <>
      <Heading
        title="Evaluation suites"
        description="Find the right benchmark, prepare its official dataset, and check execution readiness."
      />
      <FrameworkCatalog />
    </>
  );
}

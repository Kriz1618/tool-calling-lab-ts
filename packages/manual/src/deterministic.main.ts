import { pathToFileURL } from "node:url";
import { runDeterministic } from "./deterministic.ts";

async function main(): Promise<void> {
  const input = process.argv.slice(2).join(" ") || "¿Cuánto es 25 por 4?";
  const answer = await runDeterministic(input);
  console.log("\nDeterministic answer:", answer);
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main().catch((err) => {
    console.error("Error:", err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}

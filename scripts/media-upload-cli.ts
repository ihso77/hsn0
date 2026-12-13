import { loadEnvConfig } from "@next/env";

async function main() {
  loadEnvConfig(process.cwd());
  const uploader = await import("./media-upload");
  await uploader.main();
}

main().catch((error: unknown) => {
  console.error("Upload failed:", error);
  process.exitCode = 1;
});

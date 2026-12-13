import { loadEnvConfig } from "@next/env";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { RegistrationEntry } from "./media-upload";

const REGISTRATION_FILE = join(process.cwd(), "media", "registration-data.json");

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isRegistrationEntry(value: unknown): value is RegistrationEntry {
  return (
    isRecord(value) &&
    typeof value.episodeCode === "string" &&
    typeof value.season === "number" &&
    typeof value.episode === "number" &&
    typeof value.r2ObjectKey === "string" &&
    typeof value.originalFilename === "string" &&
    typeof value.fileSize === "number" &&
    typeof value.format === "string" &&
    typeof value.resolution === "string" &&
    (typeof value.videoCodec === "string" || value.videoCodec === null) &&
    (typeof value.audioCodec === "string" || value.audioCodec === null) &&
    typeof value.checksumSha256 === "string" &&
    typeof value.isAvailable === "boolean" &&
    typeof value.supabaseRegistered === "boolean"
  );
}

async function main() {
  loadEnvConfig(process.cwd());

  const contents = await readFile(REGISTRATION_FILE, "utf8");
  const parsed: unknown = JSON.parse(contents);
  if (!Array.isArray(parsed) || !parsed.every(isRegistrationEntry)) {
    throw new Error("Registration data is missing or has an invalid format.");
  }

  const availableEntries = parsed.filter((entry) => entry.isAvailable);
  if (availableEntries.length === 0) {
    throw new Error("No available uploaded episodes were found to register.");
  }

  const { registerInSupabase } = await import("./media-upload");
  const registeredEntries = await registerInSupabase(availableEntries);
  const registeredByKey = new Map(
    registeredEntries.map((entry) => [entry.r2ObjectKey, entry]),
  );
  const updatedEntries = parsed.map(
    (entry) => registeredByKey.get(entry.r2ObjectKey) ?? entry,
  );
  await writeFile(REGISTRATION_FILE, JSON.stringify(updatedEntries, null, 2), "utf8");

  const registeredCount = registeredEntries.filter((entry) => entry.supabaseRegistered).length;
  console.log(`Supabase registered: ${registeredCount}/${availableEntries.length}`);

  for (const entry of registeredEntries) {
    if (!entry.supabaseRegistered) {
      console.error(`${entry.episodeCode}: ${entry.supabaseError ?? "registration failed"}`);
    }
  }

  if (registeredCount !== availableEntries.length) {
    process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  console.error("Episode registration failed:", error);
  process.exitCode = 1;
});

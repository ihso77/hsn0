import { createHash } from "crypto";
import { createReadStream } from "fs";
import { pipeline } from "stream/promises";

/**
 * Compute SHA-256 of a file by streaming — never loads the whole file into RAM.
 */
export async function sha256File(filePath: string): Promise<string> {
  const hash = createHash("sha256");
  await pipeline(createReadStream(filePath), hash);
  return hash.digest("hex");
}

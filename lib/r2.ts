import {
  S3Client,
  GetObjectCommand,
  HeadObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { Upload } from "@aws-sdk/lib-storage";

const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
const accessKeyId = process.env.R2_ACCESS_KEY_ID;
const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
const bucketName = process.env.R2_BUCKET_NAME;
const endpoint = process.env.R2_ENDPOINT;

/**
 * Creates an S3-compatible client pointed at Cloudflare R2.
 * Includes retry configuration for transient network errors.
 */
export function createR2Client() {
  if (!accountId || !accessKeyId || !secretAccessKey || !bucketName || !endpoint) {
    throw new Error(
      "Missing R2 configuration. Set CLOUDFLARE_ACCOUNT_ID, R2_ACCESS_KEY_ID, " +
        "R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME and R2_ENDPOINT environment variables."
    );
  }

  return new S3Client({
    region: "auto",
    endpoint,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
    forcePathStyle: true,
    // AWS SDK built-in retries for transient errors
    maxAttempts: 5,
    retryMode: "adaptive",
  });
}

export { bucketName, endpoint };

/**
 * Generate a signed GET URL for private video playback.
 * The default expiry covers a full episode while keeping the URL temporary.
 */
export async function getSignedVideoUrl(
  objectKey: string,
  options: { expiresIn?: number } = {}
) {
  const client = createR2Client();
  const command = new GetObjectCommand({
    Bucket: bucketName!,
    Key: objectKey,
    ResponseContentDisposition: "inline",
    ResponseContentType: "video/mp4",
  });
  return getSignedUrl(client, command, {
    expiresIn: options.expiresIn ?? 2 * 60 * 60,
  });
}

/**
 * Verify an uploaded object exists and matches the expected size.
 */
export async function verifyUploadedObject(
  objectKey: string,
  expectedSize: number
): Promise<{ exists: boolean; sizeMatch: boolean; remoteSize?: number }> {
  const client = createR2Client();
  try {
    const resp = await client.send(
      new HeadObjectCommand({ Bucket: bucketName!, Key: objectKey })
    );
    const remoteSize = resp.ContentLength ?? 0;
    return {
      exists: true,
      sizeMatch: remoteSize === expectedSize,
      remoteSize,
    };
  } catch {
    return { exists: false, sizeMatch: false };
  }
}

export interface UploadProgress {
  key: string;
  totalBytes: number;
  uploadedBytes: number;
  percentage: number;
  currentFile: string;
  done: boolean;
  error?: string;
}

export interface R2UploadOptions {
  localFilePath: string;
  objectKey: string;
  contentType?: string;
  partSize?: number; // bytes (default 64 MB)
  concurrency?: number; // default 2
  onProgress?: (p: UploadProgress) => void;
  resumeStateDir?: string;
}

/**
 * Multipart upload to Cloudflare R2 using AWS SDK v3 Upload class.
 *
 * Features:
 *  - Automatic multipart upload for files larger than partSize
 *  - Streams from disk via createReadStream (never loads full file in RAM)
 *  - 64 MB parts, 2 concurrent operations by default
 *  - AWS SDK built-in retries for failed parts
 *  - Progress reporting via httpUploadProgress event
 *  - Persistent resume state supported by caller
 */
export async function uploadFileToR2(options: R2UploadOptions): Promise<void> {
  const client = createR2Client();
  const {
    localFilePath,
    objectKey,
    contentType = "video/mp4",
    partSize = 64 * 1024 * 1024, // 64 MB parts
    concurrency = 2,
    onProgress,
  } = options;

  // Stream from disk — never load the whole file into RAM.
  const fs = await import("node:fs");
  const stat = fs.statSync(localFilePath);
  const totalBytes = stat.size;

  const fileStream = fs.createReadStream(localFilePath, { highWaterMark: partSize });

  const upload = new Upload({
    client,
    params: {
      Bucket: bucketName!,
      Key: objectKey,
      Body: fileStream,
      ContentType: contentType,
    },
    queueSize: concurrency,
    partSize,
  });

  upload.on("httpUploadProgress", (loaded) => {
    if (onProgress) {
      onProgress({
        key: objectKey,
        totalBytes,
        uploadedBytes: loaded.loaded ?? 0,
        percentage:
          totalBytes > 0 ? Math.round(((loaded.loaded ?? 0) / totalBytes) * 100) : 0,
        currentFile: localFilePath,
        done: false,
      });
    }
  });

  await upload.done();
}

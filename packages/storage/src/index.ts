import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

let cachedR2Client: S3Client | null = null;

export function getR2Client(): S3Client {
  if (cachedR2Client) return cachedR2Client;

  const accountId = process.env.R2_ACCOUNT_ID;
  const endpoint = accountId
    ? `https://${accountId}.r2.cloudflarestorage.com`
    : "http://localhost:9000"; // Local MinIO fallback

  cachedR2Client = new S3Client({
    region: "auto",
    endpoint,
    forcePathStyle: !accountId,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID ?? "sellsquad",
      secretAccessKey:
        process.env.R2_SECRET_ACCESS_KEY ?? "sellsquad_minio_dev",
    },
  });

  return cachedR2Client;
}

export async function createPresignedUploadUrl(params: {
  objectKey: string;
  contentType: string;
  expiresInSeconds?: number;
}): Promise<{ uploadUrl: string; objectKey: string; publicUrl: string }> {
  const bucket = process.env.R2_BUCKET_NAME ?? "sellsquad-media";
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: params.objectKey,
    ContentType: params.contentType,
  });

  const uploadUrl = await getSignedUrl(getR2Client(), command, {
    expiresIn: params.expiresInSeconds ?? 600,
  });

  const publicBase =
    process.env.NEXT_PUBLIC_R2_PUBLIC_URL ?? "http://localhost:9000/sellsquad-media";

  return {
    uploadUrl,
    objectKey: params.objectKey,
    publicUrl: `${publicBase.replace(/\/$/, "")}/${params.objectKey}`,
  };
}

export async function createPresignedDownloadUrl(params: {
  objectKey: string;
  expiresInSeconds?: number;
}): Promise<string> {
  const bucket = process.env.R2_BUCKET_NAME ?? "sellsquad-media";
  const command = new GetObjectCommand({
    Bucket: bucket,
    Key: params.objectKey,
  });

  return getSignedUrl(getR2Client(), command, {
    expiresIn: params.expiresInSeconds ?? 3600,
  });
}

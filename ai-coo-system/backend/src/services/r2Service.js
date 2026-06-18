import {
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
  CopyObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import r2Client, { R2_BUCKET, R2_PUBLIC_URL } from '../config/r2.js';
import { v4 as uuidv4 } from 'uuid';
import logger from '../utils/logger.js';

/**
 * Upload a file buffer directly to R2
 */
export const uploadToR2 = async ({ buffer, key, mimeType, metadata = {} }) => {
  const command = new PutObjectCommand({
    Bucket: R2_BUCKET,
    Key: key,
    Body: buffer,
    ContentType: mimeType,
    Metadata: {
      ...metadata,
      uploadedAt: new Date().toISOString(),
    },
  });

  await r2Client.send(command);
  logger.info(`File uploaded to R2: ${key}`);
  return key;
};

/**
 * Generate a presigned URL for secure file upload (client-side direct upload)
 */
export const generateUploadUrl = async ({ key, mimeType, expiresIn = 3600 }) => {
  const command = new PutObjectCommand({
    Bucket: R2_BUCKET,
    Key: key,
    ContentType: mimeType,
  });

  const url = await getSignedUrl(r2Client, command, { expiresIn });
  return { uploadUrl: url, key };
};

/**
 * Generate a presigned URL for secure file download
 */
export const generateDownloadUrl = async ({ key, expiresIn = 3600, filename }) => {
  const command = new GetObjectCommand({
    Bucket: R2_BUCKET,
    Key: key,
    ResponseContentDisposition: filename
      ? `attachment; filename="${encodeURIComponent(filename)}"`
      : undefined,
  });

  const url = await getSignedUrl(r2Client, command, { expiresIn });
  return url;
};

/**
 * Delete a file from R2
 */
export const deleteFromR2 = async (key) => {
  const command = new DeleteObjectCommand({
    Bucket: R2_BUCKET,
    Key: key,
  });

  await r2Client.send(command);
  logger.info(`File deleted from R2: ${key}`);
};

/**
 * Get file metadata from R2
 */
export const getFileMetadata = async (key) => {
  const command = new HeadObjectCommand({
    Bucket: R2_BUCKET,
    Key: key,
  });

  return r2Client.send(command);
};

/**
 * Copy a file within R2 (for versioning)
 */
export const copyInR2 = async (sourceKey, destinationKey) => {
  const command = new CopyObjectCommand({
    Bucket: R2_BUCKET,
    CopySource: `${R2_BUCKET}/${sourceKey}`,
    Key: destinationKey,
  });

  await r2Client.send(command);
  return destinationKey;
};

/**
 * Generate a unique R2 object key
 */
export const generateR2Key = (orgId, folder, filename, extension) => {
  const timestamp = Date.now();
  const uuid = uuidv4().split('-')[0];
  const safeFilename = filename
    .replace(/[^a-z0-9._-]/gi, '_')
    .substring(0, 100);

  return `organizations/${orgId}/${folder}/${timestamp}_${uuid}_${safeFilename}.${extension}`;
};

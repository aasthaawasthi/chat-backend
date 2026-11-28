import { z } from 'zod';

// MySQL BIGINT id: accept 7 or "7", always hand back a string
export const idSchema = z
  .union([z.number().int().positive(), z.string().regex(/^[1-9]\d*$/, 'Must be a positive integer id')])
  .transform(String);

// Firestore auto-generated document id
export const firestoreIdSchema = z.string().trim().min(1).max(128).regex(/^[^/]+$/, 'Invalid id');

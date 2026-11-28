import { z } from 'zod';
import { firestoreIdSchema, idSchema } from '../../utils/schemas';

export const chatParams = z.object({ chatId: idSchema });
export const messageParams = z.object({ chatId: idSchema, messageId: firestoreIdSchema });

// API 2
export const sendMessageBody = z.object({
  senderId: idSchema,
  text: z.string().trim().min(1, 'text cannot be empty').max(4000),
});

// API 3
export const getMessagesQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  // Optional cursor for loading older messages
  before: firestoreIdSchema.optional(),
});

// API 4
export const markReadBody = z.object({ userId: idSchema });

// API 5
export const lastSeenBody = z.object({ userId: idSchema, messageId: firestoreIdSchema });

export type ChatParams = z.infer<typeof chatParams>;
export type MessageParams = z.infer<typeof messageParams>;
export type SendMessageBody = z.infer<typeof sendMessageBody>;
export type GetMessagesQuery = z.infer<typeof getMessagesQuery>;
export type MarkReadBody = z.infer<typeof markReadBody>;
export type LastSeenBody = z.infer<typeof lastSeenBody>;

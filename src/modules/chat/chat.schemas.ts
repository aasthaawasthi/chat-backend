import { z } from 'zod';
import { idSchema } from '../../utils/schemas';

export const createChatBody = z
  .object({
    userAId: idSchema,
    userBId: idSchema,
  })
  .refine((b) => b.userAId !== b.userBId, { message: 'userAId and userBId must be different' });

export type CreateChatBody = z.infer<typeof createChatBody>;

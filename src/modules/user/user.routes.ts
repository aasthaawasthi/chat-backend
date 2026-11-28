import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../middlewares/validate';
import { AppError } from '../../utils/AppError';
import { idSchema } from '../../utils/schemas';
import { chatRepository } from '../chat/chat.repository';
import { userRepository } from './user.repository';

export const userRoutes = Router();

const userParams = z.object({ userId: idSchema });

// API 6 — GET /user/:userId/chats
userRoutes.get('/:userId/chats', validate({ params: userParams }), async (_req, res) => {
  const { userId } = res.locals.params as z.infer<typeof userParams>;
  if (!(await userRepository.exists(userId))) throw AppError.notFound('User not found');

  const chats = await chatRepository.findChatsForUser(userId);
  res.json({ chats });
});

import type { Request, Response } from 'express';
import type { CreateChatBody } from './chat.schemas';
import { chatService } from './chat.service';

export const chatController = {
  // POST /chat/create
  async create(_req: Request, res: Response) {
    const { userAId, userBId } = res.locals.body as CreateChatBody;
    const { chatId, created } = await chatService.createOrGetDirectChat(userAId, userBId);
    res.status(created ? 201 : 200).json({ chatId });
  },
};

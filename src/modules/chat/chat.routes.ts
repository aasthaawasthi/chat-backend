import { Router } from 'express';
import { validate } from '../../middlewares/validate';
import { messageRoutes } from '../message/message.routes';
import { chatController } from './chat.controller';
import { createChatBody } from './chat.schemas';

export const chatRoutes = Router();

chatRoutes.post('/create', validate({ body: createChatBody }), chatController.create);

// /chat/:chatId/message/send, /chat/:chatId/messages, ...
chatRoutes.use('/:chatId', messageRoutes);

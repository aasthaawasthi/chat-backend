import { Router } from 'express';
import { validate } from '../../middlewares/validate';
import { chatService } from '../chat/chat.service';
import { messageRepository } from './message.repository';
import {
  chatParams,
  getMessagesQuery,
  lastSeenBody,
  markReadBody,
  messageParams,
  sendMessageBody,
  type ChatParams,
  type GetMessagesQuery,
  type LastSeenBody,
  type MarkReadBody,
  type MessageParams,
  type SendMessageBody,
} from './message.schemas';

// mergeParams so :chatId from the parent router is visible here
export const messageRoutes = Router({ mergeParams: true });

// API 2 — POST /chat/:chatId/message/send
messageRoutes.post('/message/send', validate({ params: chatParams, body: sendMessageBody }), async (_req, res) => {
  const { chatId } = res.locals.params as ChatParams;
  const { senderId, text } = res.locals.body as SendMessageBody;
  await chatService.assertMember(chatId, senderId);
  const message = await messageRepository.create(chatId, senderId, text);
  res.status(201).json({ message });
});

// API 3 — GET /chat/:chatId/messages?limit=50&before=<messageId>
// This API has no userId input, so it can only check that the chat exists.
// In production the user would come from an auth token and membership would be checked too.
messageRoutes.get('/messages', validate({ params: chatParams, query: getMessagesQuery }), async (_req, res) => {
  const { chatId } = res.locals.params as ChatParams;
  const { limit, before } = res.locals.query as GetMessagesQuery;
  await chatService.assertChatExists(chatId);
  const result = await messageRepository.list(chatId, limit, before);
  res.json(result);
});

// API 4 — POST /chat/:chatId/message/:messageId/read
messageRoutes.post(
  '/message/:messageId/read',
  validate({ params: messageParams, body: markReadBody }),
  async (_req, res) => {
    const { chatId, messageId } = res.locals.params as MessageParams;
    const { userId } = res.locals.body as MarkReadBody;
    await chatService.assertMember(chatId, userId);
    const { readAt } = await messageRepository.markRead(chatId, messageId, userId);
    res.json({ messageId, userId, readAt });
  },
);

// API 5 — POST /chat/:chatId/lastseen
messageRoutes.post('/lastseen', validate({ params: chatParams, body: lastSeenBody }), async (_req, res) => {
  const { chatId } = res.locals.params as ChatParams;
  const { userId, messageId } = res.locals.body as LastSeenBody;
  await chatService.assertMember(chatId, userId);
  const result = await messageRepository.updateLastSeen(chatId, userId, messageId);
  res.json({ userId, ...result });
});

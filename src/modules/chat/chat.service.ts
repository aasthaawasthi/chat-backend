import { AppError } from '../../utils/AppError';
import { userRepository } from '../user/user.repository';
import { chatRepository, directKey } from './chat.repository';

export const chatService = {
  /** API 1 — returns the existing direct chat for this pair, or creates one. */
  async createOrGetDirectChat(userAId: string, userBId: string): Promise<{ chatId: string; created: boolean }> {
    const found = await userRepository.findExistingIds([userAId, userBId]);
    if (found.length !== 2) throw AppError.notFound('One or both users do not exist');

    const existing = await chatRepository.findByDirectKey(directKey(userAId, userBId));
    if (existing) return { chatId: existing.id, created: false };

    const { chat, created } = await chatRepository.createDirectChat(userAId, userBId);
    return { chatId: chat.id, created };
  },

  /** Shared guard for every /chat/:chatId/* route. */
  async assertMember(chatId: string, userId: string): Promise<void> {
    const chat = await chatRepository.findById(chatId);
    if (!chat) throw AppError.notFound('Chat not found');
    if (!(await chatRepository.isMember(chatId, userId))) throw AppError.forbidden();
  },

  async assertChatExists(chatId: string): Promise<void> {
    if (!(await chatRepository.findById(chatId))) throw AppError.notFound('Chat not found');
  },
};

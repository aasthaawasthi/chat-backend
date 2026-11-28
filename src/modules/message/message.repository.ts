import { FieldPath, FieldValue, Timestamp } from 'firebase-admin/firestore';
import { COLLECTIONS, db } from '../../config/firebase';
import type { MemberStateDoc, MessageDoc, MessageDto } from '../../types';
import { AppError } from '../../utils/AppError';

const messagesCol = (chatId: string) =>
  db.collection(COLLECTIONS.chats).doc(chatId).collection(COLLECTIONS.messages);

const memberStateDoc = (chatId: string, userId: string) =>
  db.collection(COLLECTIONS.chats).doc(chatId).collection(COLLECTIONS.members).doc(userId);

export const toMessageDto = (chatId: string, id: string, d: MessageDoc): MessageDto => ({
  id,
  chatId,
  senderId: d.senderId,
  text: d.text,
  createdAt: d.createdAt.toDate().toISOString(),
  readBy: Object.fromEntries(Object.entries(d.readBy ?? {}).map(([u, t]) => [u, t.toDate().toISOString()])),
});

export const messageRepository = {
  /** API 2 — server timestamp, never the client's clock. */
  async create(chatId: string, senderId: string, text: string): Promise<MessageDto> {
    const ref = await messagesCol(chatId).add({
      senderId,
      text,
      createdAt: FieldValue.serverTimestamp(),
      readBy: {},
    });
    const snap = await ref.get(); // read back to get the resolved timestamp
    return toMessageDto(chatId, ref.id, snap.data() as MessageDoc);
  },

  /**
   * API 3 — the latest `limit` messages, returned oldest-first.
   * Pass `before` (a message id) to page back through older messages.
   */
  async list(
    chatId: string,
    limit: number,
    before?: string,
  ): Promise<{ messages: MessageDto[]; nextCursor: string | null }> {
    // Order by createdAt, then document id, so messages with the same timestamp keep a stable order
    let query = messagesCol(chatId).orderBy('createdAt', 'desc').orderBy(FieldPath.documentId(), 'desc').limit(limit);

    if (before) {
      const cursorSnap = await messagesCol(chatId).doc(before).get();
      if (!cursorSnap.exists) throw AppError.badRequest('Cursor message not found');
      query = query.startAfter(cursorSnap);
    }

    const snap = await query.get();
    const newestFirst = snap.docs.map((d) => toMessageDto(chatId, d.id, d.data() as MessageDoc));
    const nextCursor = snap.size === limit ? (snap.docs[snap.size - 1]?.id ?? null) : null;
    return { messages: newestFirst.reverse(), nextCursor };
  },

  /** API 4 — records that userId read this message. Idempotent: the first read time is kept. */
  async markRead(chatId: string, messageId: string, userId: string): Promise<{ readAt: string }> {
    const ref = messagesCol(chatId).doc(messageId);
    return db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) throw AppError.notFound('Message not found');
      const msg = snap.data() as MessageDoc;

      const existing = msg.readBy?.[userId];
      if (existing) return { readAt: existing.toDate().toISOString() };

      const now = Timestamp.now();
      // FieldPath (not a dotted string) so numeric ids like "7" are always a valid key
      tx.update(ref, new FieldPath('readBy', userId), now);
      return { readAt: now.toDate().toISOString() };
    });
  },

  /**
   * API 5 — moves the user's last-seen pointer to messageId.
   * The pointer only moves forward: an older message never overwrites a newer one.
   */
  async updateLastSeen(
    chatId: string,
    userId: string,
    messageId: string,
  ): Promise<{ lastSeenMessageId: string; lastSeenAt: string; updated: boolean }> {
    const newMsgRef = messagesCol(chatId).doc(messageId);
    const stateRef = memberStateDoc(chatId, userId);

    return db.runTransaction(async (tx) => {
      const [newMsgSnap, stateSnap] = await Promise.all([tx.get(newMsgRef), tx.get(stateRef)]);
      if (!newMsgSnap.exists) throw AppError.notFound('Message not found');
      const newMsg = newMsgSnap.data() as MessageDoc;

      if (stateSnap.exists) {
        const state = stateSnap.data() as MemberStateDoc;
        if (state.lastSeenMessageId === messageId) {
          return { lastSeenMessageId: messageId, lastSeenAt: state.lastSeenAt.toDate().toISOString(), updated: false };
        }
        const currentSnap = await tx.get(messagesCol(chatId).doc(state.lastSeenMessageId));
        const current = currentSnap.exists ? (currentSnap.data() as MessageDoc) : null;
        if (current && current.createdAt.toMillis() > newMsg.createdAt.toMillis()) {
          return {
            lastSeenMessageId: state.lastSeenMessageId,
            lastSeenAt: state.lastSeenAt.toDate().toISOString(),
            updated: false,
          };
        }
      }

      const now = Timestamp.now();
      tx.set(stateRef, { lastSeenMessageId: messageId, lastSeenAt: now } satisfies MemberStateDoc);
      return { lastSeenMessageId: messageId, lastSeenAt: now.toDate().toISOString(), updated: true };
    });
  },
};

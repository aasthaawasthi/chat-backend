import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../../config/mysql';
import type { Chat, ChatWithMembers } from '../../types';

interface ChatRow extends RowDataPacket {
  id: string;
  type: Chat['type'];
  name: string | null;
  created_by: string;
  created_at: Date;
}

interface ChatWithMembersRow extends ChatRow {
  member_ids: string | null;
}

export const toChat = (r: ChatRow): Chat => ({
  id: String(r.id),
  type: r.type,
  name: r.name,
  createdBy: String(r.created_by),
  createdAt: r.created_at,
});

/** Sorted, so the pair (3, 7) and (7, 3) give the same key. */
export const directKey = (a: string, b: string): string =>
  [a, b].sort((x, y) => (BigInt(x) < BigInt(y) ? -1 : 1)).join('_');

const isDuplicateEntry = (err: unknown): boolean =>
  typeof err === 'object' && err !== null && 'code' in err && err.code === 'ER_DUP_ENTRY';

export const chatRepository = {
  async findById(chatId: string): Promise<Chat | null> {
    const [rows] = await pool.query<ChatRow[]>('SELECT * FROM chats WHERE id = ?', [chatId]);
    return rows[0] ? toChat(rows[0]) : null;
  },

  async findByDirectKey(key: string, conn: Pool | PoolConnection = pool): Promise<Chat | null> {
    const [rows] = await conn.query<ChatRow[]>('SELECT * FROM chats WHERE direct_key = ?', [key]);
    return rows[0] ? toChat(rows[0]) : null;
  },

  async isMember(chatId: string, userId: string): Promise<boolean> {
    const [rows] = await pool.query<RowDataPacket[]>(
      'SELECT 1 FROM chat_members WHERE chat_id = ? AND user_id = ? LIMIT 1',
      [chatId, userId],
    );
    return rows.length > 0;
  },

  /**
   * Creates a direct chat and both memberships in one transaction.
   * If another request created the same pair at the same moment, the UNIQUE
   * direct_key rejects our insert and we return the chat that won.
   */
  async createDirectChat(userAId: string, userBId: string): Promise<{ chat: Chat; created: boolean }> {
    const key = directKey(userAId, userBId);
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [result] = await conn.query<ResultSetHeader>(
        "INSERT INTO chats (type, direct_key, created_by) VALUES ('direct', ?, ?)",
        [key, userAId],
      );
      const chatId = String(result.insertId);
      await conn.query("INSERT INTO chat_members (chat_id, user_id, role) VALUES (?, ?, 'member'), (?, ?, 'member')", [
        chatId,
        userAId,
        chatId,
        userBId,
      ]);
      await conn.commit();

      const chat = await chatRepository.findById(chatId);
      if (!chat) throw new Error('Chat disappeared right after creation');
      return { chat, created: true };
    } catch (err) {
      await conn.rollback();
      if (isDuplicateEntry(err)) {
        const existing = await chatRepository.findByDirectKey(key);
        if (existing) return { chat: existing, created: false };
      }
      throw err;
    } finally {
      conn.release();
    }
  },

  /** All chats a user belongs to, newest first, with every member's id. */
  async findChatsForUser(userId: string): Promise<ChatWithMembers[]> {
    const [rows] = await pool.query<ChatWithMembersRow[]>(
      `SELECT c.*, GROUP_CONCAT(m2.user_id ORDER BY m2.user_id) AS member_ids
         FROM chat_members m
         JOIN chats c         ON c.id = m.chat_id
         JOIN chat_members m2 ON m2.chat_id = c.id
        WHERE m.user_id = ?
        GROUP BY c.id
        ORDER BY c.created_at DESC, c.id DESC`,
      [userId],
    );
    return rows.map((r) => ({
      ...toChat(r),
      memberIds: r.member_ids ? r.member_ids.split(',') : [],
    }));
  },
};

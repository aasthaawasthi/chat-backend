import type { RowDataPacket } from 'mysql2/promise';
import { pool } from '../../config/mysql';

export const userRepository = {
  async exists(userId: string): Promise<boolean> {
    const [rows] = await pool.query<RowDataPacket[]>('SELECT 1 FROM users WHERE id = ? LIMIT 1', [userId]);
    return rows.length > 0;
  },

  /** Returns which of the given ids exist. */
  async findExistingIds(ids: string[]): Promise<string[]> {
    if (ids.length === 0) return [];
    const [rows] = await pool.query<RowDataPacket[]>('SELECT id FROM users WHERE id IN (?)', [ids]);
    return rows.map((r) => String(r.id));
  },
};

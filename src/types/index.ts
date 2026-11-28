// ---------- MySQL rows ----------

export type ChatType = 'direct' | 'group';
export type MemberRole = 'admin' | 'member';

export interface User {
  id: string;
  name: string;
  createdAt: Date;
}

export interface Chat {
  id: string;
  type: ChatType;
  name: string | null;
  createdBy: string;
  createdAt: Date;
}

export interface ChatWithMembers extends Chat {
  memberIds: string[];
}

// ---------- Firestore documents ----------
// chats/{chatId}/messages/{messageId}
export interface MessageDoc {
  senderId: string;
  text: string;
  createdAt: FirebaseFirestore.Timestamp;
  readBy: Record<string, FirebaseFirestore.Timestamp>; // userId -> when they read it
  editedAt?: FirebaseFirestore.Timestamp; // bonus
  deleted?: boolean; // bonus
}

// chats/{chatId}/members/{userId}
export interface MemberStateDoc {
  lastSeenMessageId: string;
  lastSeenAt: FirebaseFirestore.Timestamp;
}

// ---------- API responses ----------
export interface MessageDto {
  id: string;
  chatId: string;
  senderId: string;
  text: string;
  createdAt: string; // ISO 8601
  readBy: Record<string, string>;
}

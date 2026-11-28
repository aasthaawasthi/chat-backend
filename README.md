# Chat Backend

A chat backend built with **Node.js + TypeScript (strict)**, **MySQL** and **Firebase Firestore**.

- **MySQL** stores users, chats and chat membership.
- **Firestore** stores messages, read receipts and each user's last-seen message.

## Quick start

Requirements: Node.js 20+, MySQL 8, and Java 11+ (for the Firestore emulator).

**1. Install dependencies**
```bash
git clone <repo-url> && cd chat-backend
npm install
cp .env.example .env
```

**2. Set up MySQL.** Create the database and user, then run the schema, which also adds four sample users (ids 1–4):
```bash
mysql -u root -p -e "CREATE DATABASE chat_app;
CREATE USER 'chat'@'localhost' IDENTIFIED BY 'chat';
GRANT ALL ON chat_app.* TO 'chat'@'localhost';"
mysql -u chat -pchat chat_app < db/migrations/001_init.sql
```

**3. Start the Firestore emulator.** `firebase-tools` is installed as a dev dependency, so no global install is needed. Leave it running in its own terminal:
```bash
npm run emulator            # Firestore on :8080, emulator UI on http://localhost:4000
```

**4. Start the API.** In a new terminal:
```bash
npm run dev                 # API on http://localhost:3000
```

To use a real Firebase project instead of the emulator, remove `FIRESTORE_EMULATOR_HOST` from `.env` and set `GOOGLE_APPLICATION_CREDENTIALS` to your service-account JSON file. Never commit that file; it is listed in `.gitignore`.

## Try it

```bash
# 1. Create (or get) a chat between users 1 and 2
curl -X POST localhost:3000/chat/create -H 'Content-Type: application/json' -d '{"userAId":1,"userBId":2}'

# 2. Send a message (use the chatId from step 1)
curl -X POST localhost:3000/chat/1/message/send -H 'Content-Type: application/json' -d '{"senderId":1,"text":"Hi Bob!"}'

# 3. Get messages
curl 'localhost:3000/chat/1/messages?limit=50'

# 4. Bob reads the message (use the message id from step 2)
curl -X POST localhost:3000/chat/1/message/<messageId>/read -H 'Content-Type: application/json' -d '{"userId":2}'

# 5. Update Bob's last seen message
curl -X POST localhost:3000/chat/1/lastseen -H 'Content-Type: application/json' -d '{"userId":2,"messageId":"<messageId>"}'

# 6. List Alice's chats
curl localhost:3000/user/1/chats
```

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Start with hot reload (tsx) |
| `npm run build` | Compile to `dist/` |
| `npm start` | Run the compiled build |
| `npm run typecheck` | Run the type checker without emitting files |

## Project structure

```
src/
├── config/        env (zod-validated), MySQL pool, Firebase Admin
├── modules/
│   ├── chat/      routes → controller → service → repository (MySQL)
│   ├── message/   routes → repository (Firestore)
│   └── user/      routes, repository (MySQL)
├── middlewares/   validate (zod), error handler
├── utils/         AppError, shared zod schemas
├── types/         shared TypeScript types
├── app.ts         Express app
└── server.ts      entry point
db/migrations/     SQL schema + sample users
```

## API

| # | Method & path | Body / query | Response |
|---|---|---|---|
| 1 | `POST /chat/create` | `{ userAId, userBId }` | `{ chatId }` (201 if created, 200 if it already existed) |
| 2 | `POST /chat/:chatId/message/send` | `{ senderId, text }` | `{ message }` (201) |
| 3 | `GET /chat/:chatId/messages` | `?limit=50` (1–100), optional `&before=<messageId>` | `{ messages, nextCursor }`; messages oldest first |
| 4 | `POST /chat/:chatId/message/:messageId/read` | `{ userId }` | `{ messageId, userId, readAt }` |
| 5 | `POST /chat/:chatId/lastseen` | `{ userId, messageId }` | `{ userId, lastSeenMessageId, lastSeenAt, updated }` |
| 6 | `GET /user/:userId/chats` | — | `{ chats: [{ id, type, name, createdBy, createdAt, memberIds }] }` |

Errors use one shape, `{ "error": { "code", "message", "details?" } }`, with these status codes:
- 400: validation error
- 403: the user is not a member of the chat
- 404: the chat, user or message does not exist
- 500: unexpected error

## Data model

**MySQL**: `users`, `chats`, `chat_members` (see `db/migrations/001_init.sql`).

**Firestore**
```
chats/{chatId}/messages/{messageId}
  { senderId, text, createdAt: serverTimestamp, readBy: { [userId]: Timestamp } }

chats/{chatId}/members/{userId}
  { lastSeenMessageId, lastSeenAt }
```

## Design decisions

- **Create-or-get is safe under concurrency.** Each direct chat stores a `direct_key` made of the two user ids, sorted and joined (for example `3_7`). The column has a `UNIQUE` constraint, so A→B and B→A always resolve to the same chat, and two simultaneous requests can't create duplicates.
- **Message order uses the server's clock.** `createdAt` is set with `FieldValue.serverTimestamp()`, so a client with a wrong clock can't break the ordering.
- **Read receipts are stored in a `readBy` map on each message.** One read returns a message together with its receipts. For very large groups, receipts would move to a subcollection to stay within Firestore's 1 MiB document limit.
- **Last seen never moves backwards.** The update runs in a Firestore transaction and only advances the pointer when the new message is newer than the current one.
- **Membership is checked** before a message is sent, marked as read or used as last seen (403 if the user isn't in the chat).
- **Marking as read is idempotent.** Calling it twice keeps the first read time.
- **Messages are paginated with a cursor.** `nextCursor` is the oldest message's id; pass it as `before` to load older messages. Ordering uses `createdAt` and then the document id, so messages with the same timestamp keep a stable order.
- **Ids from MySQL are strings in the API** (`BIGINT` → string), which keeps them safe in JSON and in Firestore document paths.

## Assumptions

- Authentication is out of scope, so user ids come from the request, as the task specifies. In production the user would come from a verified token, and `GET /messages` would check membership.
- There is no create-user endpoint; sample users are seeded by the migration.

import express from 'express';
import { pingMysql } from './config/mysql';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler';
import { chatRoutes } from './modules/chat/chat.routes';
import { userRoutes } from './modules/user/user.routes';

export const app = express();

app.use(express.json({ limit: '100kb' }));

app.get('/health', async (_req, res) => {
  await pingMysql();
  res.json({ status: 'ok' });
});

app.use('/chat', chatRoutes);
app.use('/user', userRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

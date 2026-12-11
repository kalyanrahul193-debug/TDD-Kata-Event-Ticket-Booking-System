import { createApp } from './app';
import { getConfig } from './config/env';
import { createDatabase } from './db/database';
import { seedDatabase } from './db/seed';

async function startServer(): Promise<void> {
  const config = getConfig();
  const db = createDatabase(config.databasePath);
  await seedDatabase(db);

  const app = createApp(db);
  const server = app.listen(config.port, () => {
    console.log(`StagePass API listening on http://localhost:${config.port}`);
    console.log(`Using persistent SQLite database: ${db.dbPath}`);
  });

  const shutdown = (): void => {
    server.close(() => {
      db.close();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

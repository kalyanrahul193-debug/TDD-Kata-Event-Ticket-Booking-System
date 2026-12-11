import { getConfig } from '../config/env';
import { createDatabase } from './database';
import { seedDatabase } from './seed';

async function runSeed(): Promise<void> {
  const config = getConfig();
  const db = createDatabase(config.databasePath);
  try {
    await seedDatabase(db);
    console.log(`Database seeded successfully at ${db.dbPath}`);
  } finally {
    db.close();
  }
}

runSeed().catch((err) => {
  console.error('Failed to seed database:', err);
  process.exit(1);
});

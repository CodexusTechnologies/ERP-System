import { createApp } from './app.js';
import { config } from './config.js';
import { migrate } from './db/migrate.js';
import { seed } from './db/seed.js';

async function main() {
  if (process.env.AUTO_MIGRATE !== 'false') await migrate();
  // Load the demo company on first start when SEED_DEMO=true (skipped if users already exist).
  if (process.env.SEED_DEMO === 'true') await seed();
  createApp().listen(config.port, () => {
    console.log(`Codexus ERP API listening on http://localhost:${config.port} (${config.env})`);
  });
}

main().catch((err) => {
  console.error('Failed to start Codexus ERP API', err);
  process.exit(1);
});

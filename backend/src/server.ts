import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { createDb } from "./db/index.js";
import { createStorage } from "./storage/index.js";

try {
  const config = loadConfig();
  const storage = createStorage(config);
  const db = await createDb(config);
  createApp({ db, storage, frontendOrigin: config.FRONTEND_ORIGIN }).listen(config.PORT, () => {
    console.log(`OrgTrack API listening on port ${config.PORT}`);
  });
} catch (error) {
  console.error(error instanceof Error ? error.message : "Backend startup failed");
  process.exitCode = 1;
}

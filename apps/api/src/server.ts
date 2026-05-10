import { connectDatabase } from "./config/db.js";
import { env } from "./config/env.js";
import { createApp } from "./app.js";

await connectDatabase();

const app = createApp();
app.listen(env.PORT, () => {
  console.log(`Highliter API listening on http://localhost:${env.PORT}`);
});

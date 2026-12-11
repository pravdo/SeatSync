// Writes apps/web/local/config.json for `nx serve web` from the root .env (Nx loads it).
// apiUrl is empty: the dev server proxies /catalog, /booking, ... to the local services.
import { mkdirSync, writeFileSync } from "node:fs";

const env = ["COGNITO_USER_POOL_ID", "COGNITO_CLIENT_ID", "COGNITO_AUTH_URL"];
const missing = env.filter((name) => !process.env[name]);
if (missing.length) {
  console.error(
    `Set ${missing.join(", ")} in the root .env (see the SeatSync-Shared stack outputs).`,
  );
  process.exit(1);
}

const config = {
  apiUrl: "",
  userPoolId: process.env.COGNITO_USER_POOL_ID,
  clientId: process.env.COGNITO_CLIENT_ID,
  authUrl: process.env.COGNITO_AUTH_URL,
};
mkdirSync("apps/web/local", { recursive: true });
writeFileSync("apps/web/local/config.json", `${JSON.stringify(config, null, 2)}\n`);

// Forgot the admin password? Removes the password set in the admin panel, so
// the ADMIN_PASSWORD value from .env (or Vercel env vars) works again.
//   npm run admin:reset-password
import "dotenv/config";
import { resetAdminPassword } from "../server/auth.js";
import { getPool, USE_DB } from "../server/storage.js";

await resetAdminPassword();
console.log(
  `Admin password reset${USE_DB ? ` on Neon branch "${process.env.NEON_BRANCH ?? "?"}"` : ""}. ` +
    "Log in with ADMIN_PASSWORD from .env (or the Vercel env var)."
);
if (USE_DB) await getPool().end();

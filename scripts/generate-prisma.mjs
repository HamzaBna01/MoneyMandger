import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const nextRequire = createRequire(require.resolve("next/package.json"));
const { loadEnvConfig } = nextRequire("@next/env");
loadEnvConfig(process.cwd(), true);

let schemaPath = "prisma/schema.prisma";
let schema = readFileSync(schemaPath, "utf8");
if (process.env.DATABASE_URL?.startsWith("mysql://")) {
  // Share the production models with local XAMPP installations.
  schema = schema
    .replace(/provider\s*=\s*"postgresql"/, 'provider = "mysql"')
    .replace(/^\s*directUrl\s*=.*$/m, "");
  schemaPath = "prisma/.mysql/schema.prisma";
  if (!existsSync(schemaPath) || readFileSync(schemaPath, "utf8") !== schema) {
    mkdirSync(dirname(schemaPath), { recursive: true });
    writeFileSync(schemaPath, schema);
  }
}

const clientRequire = createRequire(require.resolve("@prisma/client/package.json"));
const cliPackage = require("prisma/package.json");
function clientCache() {
  // Prisma formats its output schema. Include both copies so that a later
  // postinstall generating the PostgreSQL client invalidates the local cache.
  try {
    const dir = dirname(clientRequire.resolve(".prisma/client/index.js"));
    if (process.platform === "win32" && !existsSync(join(dir, "query_engine-windows.dll.node"))) return null;
    const generated = readFileSync(join(dir, "schema.prisma"), "utf8");
    const fingerprint = createHash("sha256")
      .update(JSON.stringify([schema, generated, cliPackage.version, require("@prisma/client/package.json").version, process.platform, process.arch]))
      .digest("hex");
    return { path: join(dir, ".barakah-dev-client"), fingerprint };
  } catch (error) {
    if (error.code === "ENOENT" || error.code === "MODULE_NOT_FOUND") return null;
    throw error;
  }
}

const cached = clientCache();
if (cached && existsSync(cached.path) && readFileSync(cached.path, "utf8") === cached.fingerprint) {
  console.log("Using the current local Prisma client.");
} else {
  const cli = join(dirname(require.resolve("prisma/package.json")), cliPackage.bin.prisma);
  const result = spawnSync(process.execPath, [cli, "generate", "--schema", schemaPath], {
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
  if (process.exitCode === 0) {
    const generated = clientCache();
    if (generated) writeFileSync(generated.path, generated.fingerprint);
  }
}

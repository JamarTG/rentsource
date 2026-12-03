// tsc only compiles TypeScript, so copy the SQL migrations next to the compiled migrate.js
// (dist/db/migrations). Without them the built API can't run `node dist/db/migrate.js`.
import { cpSync, rmSync } from 'node:fs';

const from = new URL('../src/db/migrations', import.meta.url);
const to = new URL('../dist/db/migrations', import.meta.url);
rmSync(to, { recursive: true, force: true });
cpSync(from, to, { recursive: true });

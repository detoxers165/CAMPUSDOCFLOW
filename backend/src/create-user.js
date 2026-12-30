import 'dotenv/config';
import path from 'node:path';
import readline from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { createUser } from './auth.js';

const [email, institution, name] = process.argv.slice(2);
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const password = await rl.question('Password (8+ characters, shown as you type): ');
rl.close();
const dir = process.env.DATA_DIR || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../data');
try {
  await createUser(dir, { email, password, institution, name });
  console.log(`Created user ${email}`);
} catch (e) {
  console.error(e.message);
  process.exit(1);
}

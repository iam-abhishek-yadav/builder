// Turns a password you choose into the STUDIO_PASSWORD_HASH value for /studio.
//
//   pnpm studio:hash
//
// Type the password at the prompt (shown as *). Put the printed line in .env.local
// and in Vercel (Production), then redeploy. Changing the hash signs out every Studio session.

import { hashPassword } from "../src/lib/studio/password-hash";

/** Reads one line from a terminal without echoing it; shows * per character. */
function askHidden(question: string): Promise<string> {
  return new Promise((resolve) => {
    const stdin = process.stdin;
    process.stdout.write(question);
    let value = "";
    stdin.setRawMode(true);
    stdin.setEncoding("utf8");
    stdin.resume();
    const onData = (chunk: string) => {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n") {
          stdin.off("data", onData);
          stdin.setRawMode(false);
          stdin.pause();
          process.stdout.write("\n");
          resolve(value);
          return;
        }
        if (ch === "\u0003") {
          // Ctrl+C
          stdin.setRawMode(false);
          process.stdout.write("\n");
          process.exit(130);
        }
        if (ch === "\u007f" || ch === "\b") {
          if (value.length) {
            value = value.slice(0, -1);
            process.stdout.write("\b \b");
          }
          continue;
        }
        if (ch < " ") continue; // other control keys
        value += ch;
        process.stdout.write("*");
      }
    };
    stdin.on("data", onData);
  });
}

/** Piped input (e.g. `echo ... | pnpm studio:hash`): first two lines. */
async function readPiped(): Promise<[string, string]> {
  let text = "";
  for await (const chunk of process.stdin) text += chunk;
  const [a = "", b = ""] = text.split(/\r?\n/);
  return [a, b];
}

let password: string;
let again: string;
if (process.stdin.isTTY) {
  password = await askHidden("Studio password: ");
  again = await askHidden("Again: ");
} else {
  [password, again] = await readPiped();
}

if (password.length < 12) {
  console.error("Use at least 12 characters.");
  process.exit(1);
}
if (again !== password) {
  console.error("The passwords don't match.");
  process.exit(1);
}

console.log(`\nSTUDIO_PASSWORD_HASH="${await hashPassword(password)}"`);

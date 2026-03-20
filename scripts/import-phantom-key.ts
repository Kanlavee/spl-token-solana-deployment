/**
 * Import a Phantom wallet private key into Solana CLI keypair format.
 *
 * How to get your private key from Phantom:
 *   1. Open Phantom → click the gear icon (Settings)
 *   2. Go to "Security & Privacy" → "Export Private Key"
 *   3. Enter your Phantom password
 *   4. Copy the base58 private key shown
 *
 * Then run:
 *   PHANTOM_PRIVATE_KEY=<your-base58-key> tsx scripts/import-phantom-key.ts
 *
 * This writes the keypair JSON to ~/.config/solana/id.json so the
 * deployment script can use it automatically.
 */

import { Keypair } from "@solana/web3.js";
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { resolve } from "node:path";
import { createInterface } from "node:readline";

// Minimal base58 decoder — avoids adding a direct bs58 dependency.
const BASE58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

function decodeBase58(input: string): Uint8Array {
  const bytes = [0];
  for (const char of input) {
    let carry = BASE58_ALPHABET.indexOf(char);
    if (carry < 0) throw new Error(`Invalid base58 character: '${char}'`);
    for (let i = 0; i < bytes.length; i++) {
      carry += bytes[i] * 58;
      bytes[i] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }
  // Add leading zero bytes for leading '1's in the input
  for (const char of input) {
    if (char === "1") bytes.push(0);
    else break;
  }
  return new Uint8Array(bytes.reverse());
}

async function prompt(question: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

async function main(): Promise<void> {
  let privateKeyBase58 = process.env.PHANTOM_PRIVATE_KEY?.trim();

  if (!privateKeyBase58) {
    privateKeyBase58 = await prompt("Paste your Phantom private key (base58): ");
  }

  if (!privateKeyBase58) {
    throw new Error("No private key provided.");
  }

  // Decode base58 → Uint8Array → Keypair
  let keypair: Keypair;
  try {
    const secretKey = decodeBase58(privateKeyBase58);
    keypair = Keypair.fromSecretKey(secretKey);
  } catch {
    throw new Error(
      "Failed to decode private key. Make sure you copied the base58 key from Phantom (not the seed phrase)."
    );
  }

  const outputPath = resolve(homedir(), ".config", "solana", "id.json");
  const outputDir = resolve(homedir(), ".config", "solana");

  if (!existsSync(outputDir)) {
    mkdirSync(outputDir, { recursive: true });
  }

  // Warn if a keypair already exists
  if (existsSync(outputPath)) {
    const overwrite = await prompt(
      `\nKeypair already exists at ${outputPath}.\nOverwrite? (yes/no): `
    );
    if (overwrite.toLowerCase() !== "yes") {
      console.log("Aborted. Existing keypair was not changed.");
      process.exit(0);
    }
  }

  // Write as JSON byte array — the format Solana CLI expects
  const secretKeyArray = Array.from(keypair.secretKey);
  writeFileSync(outputPath, JSON.stringify(secretKeyArray), { mode: 0o600 });

  console.log(`\nKeypair saved to: ${outputPath}`);
  console.log(`Public key:       ${keypair.publicKey.toBase58()}`);
  console.log("\nYou can now run: npm run deploy:testnet");
}

main().catch((error: unknown) => {
  console.error("Error:", error instanceof Error ? error.message : String(error));
  process.exit(1);
});

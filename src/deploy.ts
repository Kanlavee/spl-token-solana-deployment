import "dotenv/config";

import {
  Cluster,
  Connection,
  Keypair,
  PublicKey,
  clusterApiUrl,
} from "@solana/web3.js";
import {
  createAssociatedTokenAccount,
  createMint,
  getAccount,
  mintTo,
} from "@solana/spl-token";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { resolve } from "node:path";

type SupportedCluster = "devnet" | "testnet" | "mainnet-beta";

const SUPPORTED_CLUSTERS: SupportedCluster[] = [
  "devnet",
  "testnet",
  "mainnet-beta",
];

function readRequiredNumber(name: string, fallback: string): number {
  const raw = process.env[name] ?? fallback;
  const value = Number(raw);

  if (!Number.isFinite(value)) {
    throw new Error(`${name} must be a finite number. Received: ${raw}`);
  }

  return value;
}

function readRequiredString(name: string, fallback: string): string {
  const value = process.env[name]?.trim();
  return value && value.length > 0 ? value : fallback;
}

function parseCluster(value: string | undefined): SupportedCluster {
  const cluster = (value ?? "testnet") as SupportedCluster;

  if (!SUPPORTED_CLUSTERS.includes(cluster)) {
    throw new Error(
      `Unsupported SOLANA_CLUSTER "${value}". Use one of: ${SUPPORTED_CLUSTERS.join(", ")}`,
    );
  }

  return cluster;
}

function expandHomePath(filePath: string): string {
  if (filePath.startsWith("~/")) {
    return resolve(homedir(), filePath.slice(2));
  }

  return resolve(filePath);
}

function loadKeypair(): Keypair {
  const keypairPath = expandHomePath(
    process.env.SOLANA_KEYPAIR_PATH ?? "~/.config/solana/id.json",
  );

  if (!existsSync(keypairPath)) {
    throw new Error(`Keypair file not found at ${keypairPath}`);
  }

  const secret = JSON.parse(readFileSync(keypairPath, "utf8")) as number[];
  return Keypair.fromSecretKey(Uint8Array.from(secret));
}

function parseOptionalPublicKey(name: string): PublicKey | null {
  const value = process.env[name]?.trim();

  if (!value) {
    return null;
  }

  return new PublicKey(value);
}

function toBaseUnits(amount: string, decimals: number): bigint {
  if (!/^\d+(\.\d+)?$/.test(amount)) {
    throw new Error(`INITIAL_SUPPLY must be a positive number. Received: ${amount}`);
  }

  const [wholePart, fractionalPart = ""] = amount.split(".");

  if (fractionalPart.length > decimals) {
    throw new Error(
      `INITIAL_SUPPLY has too many decimal places for TOKEN_DECIMALS=${decimals}.`,
    );
  }

  const whole = BigInt(wholePart);
  const paddedFraction = `${fractionalPart}${"0".repeat(decimals)}`.slice(0, decimals);
  const fraction = paddedFraction ? BigInt(paddedFraction) : 0n;
  const scale = 10n ** BigInt(decimals);

  if (whole < 0n || fraction < 0n) {
    throw new Error("INITIAL_SUPPLY cannot be negative.");
  }

  return whole * scale + fraction;
}

async function main(): Promise<void> {
  const cluster = parseCluster(process.env.SOLANA_CLUSTER);
  const rpcUrl = process.env.SOLANA_RPC_URL?.trim() || clusterApiUrl(cluster as Cluster);
  const connection = new Connection(rpcUrl, "confirmed");
  const payer = loadKeypair();
  const decimals = readRequiredNumber("TOKEN_DECIMALS", "9");
  const initialSupply = readRequiredString("INITIAL_SUPPLY", "1000000");
  const mintAuthority = payer.publicKey;
  const freezeAuthority = parseOptionalPublicKey("TOKEN_FREEZE_AUTHORITY");

  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 18) {
    throw new Error("TOKEN_DECIMALS must be an integer between 0 and 18.");
  }

  const mintAmount = toBaseUnits(initialSupply, decimals);

  console.log(`Cluster: ${cluster}`);
  console.log(`RPC URL: ${rpcUrl}`);
  console.log(`Deployer: ${payer.publicKey.toBase58()}`);

  const mint = await createMint(
    connection,
    payer,
    mintAuthority,
    freezeAuthority,
    decimals,
  );

  const tokenAccount = await createAssociatedTokenAccount(
    connection,
    payer,
    mint,
    payer.publicKey,
  );

  const signature = await mintTo(
    connection,
    payer,
    mint,
    tokenAccount,
    payer,
    mintAmount,
  );

  const account = await getAccount(connection, tokenAccount);

  console.log(`Mint address: ${mint.toBase58()}`);
  console.log(`Associated token account: ${tokenAccount.toBase58()}`);
  console.log(`Mint transaction: ${signature}`);
  console.log(`Minted raw amount: ${account.amount.toString()}`);
  console.log(`Minted UI amount: ${initialSupply}`);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Deployment failed: ${message}`);
  process.exit(1);
});

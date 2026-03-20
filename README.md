# ERC20-like Token Deployment on Solana

This project creates an SPL token mint and optionally mints an initial supply to your wallet on Solana.

Solana does not support Ethereum ERC-20 contracts directly. The closest equivalent is an SPL token mint. This setup gives you a clean deployment flow for Solana `testnet` or `devnet`.

## What this does

- Connects to a Solana cluster
- Loads your deployer keypair
- Creates a new SPL token mint
- Creates the deployer's associated token account
- Mints an initial token supply

## Prerequisites

- Node.js 20+
- A Solana keypair, usually at `~/.config/solana/id.json`
- Enough SOL on the target cluster for fees

## Setup

1. Install dependencies:

```bash
npm install
```

2. Copy the environment file:

```bash
cp .env.example .env
```

3. Edit `.env`:

- `SOLANA_CLUSTER`: `testnet` or `devnet`
- `SOLANA_RPC_URL`: optional custom RPC endpoint
- `SOLANA_KEYPAIR_PATH`: optional path to your keypair JSON
- `TOKEN_DECIMALS`: token decimals, defaults to `9`
- `INITIAL_SUPPLY`: human-readable amount to mint, defaults to `1000000`
- `TOKEN_FREEZE_AUTHORITY`: optional public key with freeze permission

## Run

For testnet:

```bash
npm run deploy:testnet
```

For devnet:

```bash
npm run deploy:devnet
```

Or use whatever cluster is set in `.env`:

```bash
npm run deploy
```

## Important note about testnet

Solana `testnet` is primarily intended for validator and network testing. For most token-app development, `devnet` is usually easier because faucet support and tooling are more common there. This project still supports `testnet` if that is what you need.

## Output

The deploy script prints:

- Network and RPC URL
- Deployer wallet address
- Created mint address
- Associated token account address
- Minted raw and UI token amounts

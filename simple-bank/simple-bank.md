# Simple Bank Program

An on-chain bank program deployed to **Solana Devnet** that lets any wallet create a personal bank account, deposit SOL, and withdraw SOL.

---

## Program Details

| Field | Value |
|-------|-------|
| **Program ID** | `7EXZwDPSfVQzPzq4ptDcZxM4mct1qcGKgkKP9dCHei8P` |
| **Network** | Solana Devnet |
| **Deploy authority** | `24qDqA2KZ9BUYd7eamNuBtz1VhfjeBYwHrGKKvrEQW2n` |
| **Explorer** | [View on Solana Explorer](https://explorer.solana.com/address/7EXZwDPSfVQzPzq4ptDcZxM4mct1qcGKgkKP9dCHei8P?cluster=devnet) |

---

## How It Works

Each wallet gets a **personal bank account** stored as a PDA (Program Derived Address) with the seed `["bank", <wallet_pubkey>]`.

The PDA holds the deposited SOL directly as account lamports. The program tracks the balance in an on-chain `BankAccount` struct.

```
BankAccount {
  owner:   Pubkey,   // wallet that created this account
  balance: u64,      // deposited lamports (1 SOL = 1_000_000_000 lamports)
  bump:    u8,       // PDA bump seed
}
```

---

## Instructions

### 1. `initialize` — Create your bank account

Must be called once before you can deposit or withdraw.

**Accounts:**
- `bank_account` — PDA created for the signer (payer)
- `owner` — the signer (your wallet)
- `system_program`

**Example (TypeScript / Anchor):**
```typescript
await program.methods
  .initialize()
  .accounts({ owner: wallet.publicKey })
  .rpc();
```

---

### 2. `deposit` — Deposit SOL into your bank

Transfers SOL from your wallet into the bank PDA.

**Parameter:** `amount: u64` — amount in **lamports** (e.g., `0.5 SOL = 500_000_000`)

**Accounts:**
- `bank_account` — your PDA
- `owner` — the signer (your wallet)
- `system_program`

**Example — deposit 0.5 SOL:**
```typescript
import { LAMPORTS_PER_SOL } from "@solana/web3.js";
import BN from "bn.js";

await program.methods
  .deposit(new BN(0.5 * LAMPORTS_PER_SOL))
  .accounts({ owner: wallet.publicKey })
  .rpc();
```

---

### 3. `withdraw` — Withdraw SOL from your bank

Transfers SOL from the bank PDA back to your wallet. Only the account owner can withdraw.

**Parameter:** `amount: u64` — amount in **lamports**

**Accounts:**
- `bank_account` — your PDA
- `owner` — the signer (your wallet)

**Example — withdraw 0.1 SOL:**
```typescript
await program.methods
  .withdraw(new BN(0.1 * LAMPORTS_PER_SOL))
  .accounts({ owner: wallet.publicKey })
  .rpc();
```

---

## Quick Start

### Prerequisites

- Solana CLI ≥ 3.1 (`solana --version`)
- Node.js ≥ 18 + Yarn
- A funded devnet wallet

### Install dependencies

```bash
cd simple-bank
yarn install
```

### Run tests against devnet

```bash
# Make sure your Solana CLI is pointed at devnet
solana config set --url devnet

# Run the Anchor test suite  
anchor test --skip-local-validator
```

---

## Using the spl-token CLI (alternative)

You can also read your bank account state directly with the Solana CLI:

```bash
# Check the PDA balance
solana balance <BANK_PDA_ADDRESS> --url devnet

# Confirm the deploy transaction
solana confirm 2EqigmKXCLj7uRfHhuJXF8eHMEjbiAa5xKjuJGxZjjRLJ8A9pJxYvm78SdfAWGCJLuR4DJfW5UckdM9HexGGpaLh --url devnet
```

---

## Error Codes

| Code | Message |
|------|---------|
| `ZeroAmount` | Amount must be greater than zero |
| `InsufficientFunds` | Insufficient funds in bank account |
| `Overflow` | Arithmetic overflow |
| `Unauthorized` | Signer is not the account owner |

---

## Project Structure

```
simple-bank/
├── Anchor.toml                    # Anchor config (cluster = devnet)
├── programs/
│   └── simple-bank/
│       └── src/
│           └── lib.rs             # Rust program (initialize, deposit, withdraw)
├── tests/
│   └── simple-bank.ts             # TypeScript integration tests
└── target/
    └── deploy/
        ├── simple_bank.so         # Compiled BPF program
        └── simple_bank-keypair.json
```

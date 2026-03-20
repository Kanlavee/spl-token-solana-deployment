import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { SimpleBank } from "../target/types/simple_bank";
import { PublicKey } from "@solana/web3.js";
import assert from "assert";

describe("simple-bank", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.SimpleBank as Program<SimpleBank>;
  const owner = provider.wallet as anchor.Wallet;

  let bankPda: PublicKey;
  let bankBump: number;

  before(async () => {
    [bankPda, bankBump] = PublicKey.findProgramAddressSync(
      [Buffer.from("bank"), owner.publicKey.toBuffer()],
      program.programId
    );
    console.log("Program ID :", program.programId.toBase58());
    console.log("Owner      :", owner.publicKey.toBase58());
    console.log("Bank PDA   :", bankPda.toBase58());
  });

  it("initialize — creates a bank account", async () => {
    const tx = await program.methods
      .initialize()
      .accounts({ owner: owner.publicKey })
      .rpc();
    console.log("Initialize tx:", tx);

    const account = await program.account.bankAccount.fetch(bankPda);
    assert.ok(account.owner.equals(owner.publicKey), "owner mismatch");
    assert.strictEqual(account.balance.toNumber(), 0, "initial balance should be 0");
    assert.strictEqual(account.bump, bankBump, "bump mismatch");
  });

  it("deposit — transfers SOL into the bank", async () => {
    const depositAmount = new anchor.BN(0.1 * anchor.web3.LAMPORTS_PER_SOL); // 0.1 SOL

    const tx = await program.methods
      .deposit(depositAmount)
      .accounts({ owner: owner.publicKey })
      .rpc();
    console.log("Deposit tx:", tx);

    const account = await program.account.bankAccount.fetch(bankPda);
    assert.ok(
      account.balance.eq(depositAmount),
      `Expected balance ${depositAmount}, got ${account.balance}`
    );
    console.log("Balance after deposit:", account.balance.toString(), "lamports");
  });

  it("withdraw — transfers SOL back to the owner", async () => {
    const withdrawAmount = new anchor.BN(0.05 * anchor.web3.LAMPORTS_PER_SOL); // 0.05 SOL
    const beforeAccount = await program.account.bankAccount.fetch(bankPda);
    const expectedBalance = beforeAccount.balance.sub(withdrawAmount);

    const tx = await program.methods
      .withdraw(withdrawAmount)
      .accounts({ owner: owner.publicKey })
      .rpc();
    console.log("Withdraw tx:", tx);

    const afterAccount = await program.account.bankAccount.fetch(bankPda);
    assert.ok(
      afterAccount.balance.eq(expectedBalance),
      `Expected balance ${expectedBalance}, got ${afterAccount.balance}`
    );
    console.log("Balance after withdraw:", afterAccount.balance.toString(), "lamports");
  });

  it("withdraw — fails when amount exceeds balance", async () => {
    const tooMuch = new anchor.BN(100 * anchor.web3.LAMPORTS_PER_SOL);
    try {
      await program.methods
        .withdraw(tooMuch)
        .accounts({ owner: owner.publicKey })
        .rpc();
      assert.fail("Expected transaction to fail with InsufficientFunds");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      assert.ok(msg.includes("InsufficientFunds") || msg.includes("insufficient"),
        `Unexpected error: ${msg}`);
      console.log("Correctly rejected over-withdrawal.");
    }
  });
});

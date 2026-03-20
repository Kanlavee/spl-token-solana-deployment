use anchor_lang::prelude::*;
use anchor_lang::system_program;

declare_id!("7EXZwDPSfVQzPzq4ptDcZxM4mct1qcGKgkKP9dCHei8P");

/// Space layout: 8 (discriminator) + 32 (owner pubkey) + 8 (balance u64) + 1 (bump u8)
const BANK_ACCOUNT_SIZE: usize = 8 + 32 + 8 + 1;

#[program]
pub mod simple_bank {
    use super::*;

    /// Create a bank account for the signer. Must be called once before deposit/withdraw.
    pub fn initialize(ctx: Context<InitializeBankAccount>) -> Result<()> {
        let bank = &mut ctx.accounts.bank_account;
        bank.owner = ctx.accounts.owner.key();
        bank.balance = 0;
        bank.bump = ctx.bumps.bank_account;
        msg!("Bank account created for {}", bank.owner);
        Ok(())
    }

    /// Deposit `amount` lamports (1 SOL = 1_000_000_000 lamports) into the bank.
    pub fn deposit(ctx: Context<Deposit>, amount: u64) -> Result<()> {
        require!(amount > 0, BankError::ZeroAmount);

        // Transfer SOL from user wallet → PDA via system_program CPI
        let cpi_ctx = CpiContext::new(
            ctx.accounts.system_program.to_account_info(),
            system_program::Transfer {
                from: ctx.accounts.owner.to_account_info(),
                to: ctx.accounts.bank_account.to_account_info(),
            },
        );
        system_program::transfer(cpi_ctx, amount)?;

        let bank = &mut ctx.accounts.bank_account;
        bank.balance = bank.balance.checked_add(amount).ok_or(BankError::Overflow)?;

        msg!("Deposited {} lamports. Balance: {} lamports", amount, bank.balance);
        Ok(())
    }

    /// Withdraw `amount` lamports from the bank back to the owner wallet.
    pub fn withdraw(ctx: Context<Withdraw>, amount: u64) -> Result<()> {
        require!(amount > 0, BankError::ZeroAmount);
        require!(
            ctx.accounts.bank_account.balance >= amount,
            BankError::InsufficientFunds
        );

        // The PDA is owned by this program, so we can move lamports directly
        let bank = &mut ctx.accounts.bank_account;
        let owner = &ctx.accounts.owner;

        **bank.to_account_info().try_borrow_mut_lamports()? -= amount;
        **owner.to_account_info().try_borrow_mut_lamports()? += amount;

        bank.balance = bank.balance.checked_sub(amount).ok_or(BankError::Overflow)?;

        msg!("Withdrew {} lamports. Balance: {} lamports", amount, bank.balance);
        Ok(())
    }
}

// ── Accounts ──────────────────────────────────────────────────────────────────

#[account]
pub struct BankAccount {
    pub owner: Pubkey,
    pub balance: u64,
    pub bump: u8,
}

#[derive(Accounts)]
pub struct InitializeBankAccount<'info> {
    #[account(
        init,
        payer = owner,
        space = BANK_ACCOUNT_SIZE,
        seeds = [b"bank", owner.key().as_ref()],
        bump
    )]
    pub bank_account: Account<'info, BankAccount>,

    #[account(mut)]
    pub owner: Signer<'info>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Deposit<'info> {
    #[account(
        mut,
        seeds = [b"bank", owner.key().as_ref()],
        bump = bank_account.bump,
        has_one = owner @ BankError::Unauthorized,
    )]
    pub bank_account: Account<'info, BankAccount>,

    #[account(mut)]
    pub owner: Signer<'info>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Withdraw<'info> {
    #[account(
        mut,
        seeds = [b"bank", owner.key().as_ref()],
        bump = bank_account.bump,
        has_one = owner @ BankError::Unauthorized,
    )]
    pub bank_account: Account<'info, BankAccount>,

    #[account(mut)]
    pub owner: Signer<'info>,
}

// ── Errors ────────────────────────────────────────────────────────────────────

#[error_code]
pub enum BankError {
    #[msg("Amount must be greater than zero")]
    ZeroAmount,
    #[msg("Insufficient funds in bank account")]
    InsufficientFunds,
    #[msg("Arithmetic overflow")]
    Overflow,
    #[msg("Signer is not the account owner")]
    Unauthorized,
}

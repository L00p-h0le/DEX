import { expect, test, type Page } from '@playwright/test';

/**
 * One user journey, in order, on a real chain: faucet → swap (approve + swap) → multi-hop quote →
 * add liquidity → see the position → remove it with an EIP-2612 permit signature instead of an approval.
 */
test.describe.configure({ mode: 'serial' });

/** Waits for the transaction modal to confirm, then closes it. */
async function confirmTx(page: Page) {
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('Transaction failed')).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: 'Done' })).toBeVisible({ timeout: 30_000 });
  await dialog.getByRole('button', { name: 'Done' }).click();
  await expect(dialog).toBeHidden();
}

/** Clicks through any "Approve X" steps (they run without the modal) until `next` is offered. */
async function approveUntil(page: Page, next: RegExp) {
  const action = page.getByRole('button', { name: new RegExp(`^(Approve |${next.source})`) }).first();
  for (let i = 0; i < 3; i++) {
    await expect(action).toBeEnabled({ timeout: 30_000 });
    const label = (await action.textContent()) ?? '';
    if (!label.startsWith('Approve')) return;
    await action.click();
    await expect(page.getByRole('button', { name: label.trim() })).toHaveCount(0, { timeout: 30_000 });
  }
}

test('the mock wallet is connected as the E2E account', async ({ page }) => {
  await page.goto('/swap');
  await expect(page.getByRole('banner').getByText('0x15d3…6A65')).toBeVisible();
});

test('claims test tokens from the faucet', async ({ page }) => {
  await page.goto('/faucet');
  for (const symbol of ['USDC', 'WETH']) {
    const claim = page.getByRole('button', { name: new RegExp(`^Claim [\\d,.]+ ${symbol}$`) });
    await expect(claim).toBeEnabled();
    await claim.click();
    // the cooldown kicks in once the claim is mined
    await expect(claim).toHaveCount(0, { timeout: 30_000 });
  }
});

test('swaps USDC for WETH after approving', async ({ page }) => {
  await page.goto('/swap?in=USDC&out=WETH');
  await page.getByLabel('You pay').fill('100');
  await expect(page.getByLabel('You receive')).not.toHaveValue('', { timeout: 20_000 });
  await approveUntil(page, /Swap/);
  // the card's button comes first; the site footer further down has a "Swap" item too
  await page.getByRole('button', { name: /^Swap/ }).first().click();
  await confirmTx(page);
  await expect(page.getByLabel('You pay')).toHaveValue('');
});

test('routes USDC → WBTC through the best of several paths', async ({ page }) => {
  await page.goto('/swap?in=USDC&out=WBTC');
  await page.getByLabel('You pay').fill('250');
  await expect(page.getByLabel('You receive')).not.toHaveValue('', { timeout: 20_000 });
  await page.getByRole('button', { name: /Show details/ }).click();
  await expect(page.getByText(/best of \d+ routes/)).toBeVisible();
  await expect(page.getByText('Minimum received')).toBeVisible();
});

test('adds USDC/WETH liquidity and sees the position', async ({ page }) => {
  await page.goto('/liquidity?a=USDC&b=WETH');
  await page.getByLabel('Deposit A').fill('200');
  await expect(page.getByLabel('Deposit B')).not.toHaveValue('');
  await approveUntil(page, /Add liquidity/);
  await page.getByRole('button', { name: 'Add liquidity' }).click();
  await confirmTx(page);

  await page.goto('/positions');
  await expect(page.getByRole('heading', { name: 'USDC/WETH' })).toBeVisible();
});

test('removes liquidity with a permit signature (no approval transaction)', async ({ page }) => {
  await page.goto('/liquidity?a=USDC&b=WETH&tab=remove');
  await page.getByRole('button', { name: '50%' }).click();
  await expect(page.getByLabel('LP tokens to burn')).not.toHaveValue('');
  await page.getByRole('button', { name: 'Sign to remove (no gas)' }).click();
  await page.getByRole('button', { name: 'Remove liquidity' }).click();
  await confirmTx(page);
});

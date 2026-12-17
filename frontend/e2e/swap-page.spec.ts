import { expect, test, type Locator, type Page } from '@playwright/test';

// evaluated in the page: the site's current accent colour
const PRIMARY = "getComputedStyle(document.documentElement).getPropertyValue('--primary').trim()";
// evaluated in the page: the smoothed view (AppLayout's #smooth-content) has caught up with the scroll
const SETTLED = "Math.abs(new DOMMatrix(getComputedStyle(document.getElementById('smooth-content')).transform).m42 + window.scrollY) < 1";

/**
 * Clicks where the element is on screen, as a visitor would. locator.click() may first scroll the
 * element into view, which on the smooth-scrolled page scrolls ScrollSmoother's fixed wrapper; the
 * smoother then moves the view back between mouse down and up, and the click misses.
 */
async function clickInPlace(page: Page, target: Locator) {
  const box = await target.boundingBox();
  if (!box) throw new Error('nothing to click: the element has no box');
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

/** Scrolls the page (not the smoother's wrapper) until `target` is near the top, then waits for the smoothed view to catch up. */
async function scrollToIt(page: Page, target: Locator) {
  await page.waitForFunction(SETTLED, undefined, { timeout: 15_000 });
  // once settled, the box is where the element sits in the viewport
  const box = await target.boundingBox();
  if (!box) throw new Error('nothing to scroll to: the element has no box');
  await page.evaluate(`window.scrollTo(0, window.scrollY + ${box.y} - 120)`);
  await page.waitForFunction(SETTLED, undefined, { timeout: 15_000 });
}

test.describe('swap page (swap card + hero shader + bento + pools + footer)', () => {
  test('/ redirects to the swap page; the hero card quotes, and a feature card sets a multi-hop pair', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/');
    await expect(page).toHaveURL(/\/swap$/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    // the dot hands load lazily and run on WebGL (SwiftShader in headless Chromium)
    await expect(page.locator('canvas[data-dot-renderer="webgl"]')).toHaveCount(1);
    // with no pair in the URL the card shows USDC → WETH
    await page.getByLabel('You pay').fill('50');
    await expect(page.getByLabel('You receive')).not.toHaveValue('', { timeout: 20_000 });

    // the bento's routing card sets a multi-hop pair in the URL and returns to the card
    const routing = page.getByRole('button', { name: 'Smart routing' });
    await scrollToIt(page, routing);
    await expect(page.getByRole('heading', { name: 'Built from the curve up.' })).toBeVisible();
    await clickInPlace(page, routing);
    await expect(page).toHaveURL(/in=USDC&out=WBTC/);
    expect(errors).toEqual([]);
  });

  test('the pools section lists the live pools and models fee yield for the picked one', async ({ page }) => {
    await page.goto('/swap');
    const pools = page.locator('#pools');
    // DeployAll seeds three pools; their reserves come from the chain
    await expect(pools.locator('tbody tr')).toHaveCount(3, { timeout: 20_000 });
    await scrollToIt(page, pools.locator('table'));
    const modeler = pools.getByRole('heading', { level: 3 });
    const pick = pools.getByRole('button', { name: /^USDC \/ WETH/ });
    await clickInPlace(page, pick);
    await expect(pick).toHaveAttribute('aria-pressed', 'true');
    await expect(modeler).toHaveText('USDC / WETH');
    // the pool share needs only the deposit; the APR waits for a volume (no indexer in E2E)
    await expect(pools.getByText('Pool share').locator('xpath=..')).toContainText('%');
    await pools.getByLabel('Assumed 24h volume').fill('100000');
    await expect(pools.getByText('Est. APR', { exact: true }).last().locator('xpath=..')).toContainText('%');
    await expect(pools.getByRole('link', { name: 'Add liquidity to USDC / WETH' })).toHaveAttribute('href', /\/liquidity\?a=.+&b=.+/);
  });

  test('the call-to-action card and the site footer link out', async ({ page }) => {
    await page.goto('/swap');
    await expect(page.getByLabel('You pay')).toBeVisible();
    await scrollToIt(page, page.locator('footer'));
    await expect(page.getByRole('heading', { name: 'Ready to swap on UNIDEX' })).toBeVisible();
    const footer = page.getByRole('navigation', { name: 'Footer' });
    await expect(footer.getByRole('link', { name: /GitHub Repository/ })).toHaveAttribute('href', /github\.com/);
    // in-page items scroll to their section
    await clickInPlace(page, footer.getByRole('button', { name: 'Liquidity Pools' }));
    await page.waitForFunction(SETTLED, undefined, { timeout: 15_000 });
    await expect.poll(() => page.evaluate("Math.round(document.getElementById('pools').getBoundingClientRect().top)")).toBeLessThan(200);
    await scrollToIt(page, page.locator('footer'));
    await clickInPlace(page, footer.getByRole('link', { name: 'Testnet Faucet' }));
    await expect(page).toHaveURL(/\/faucet$/);
  });

  test('the shader settings panel recolours the site live, and resets', async ({ page }) => {
    await page.goto('/swap');
    await expect(page.getByLabel('You pay')).toBeVisible();
    // the panel shows in dev (the E2E server) or with ?tune; visitors to a build never get it
    const toggle = page.getByRole('button', { name: /^Shader/ });
    if (await toggle.count()) {
      await toggle.click();
      await page.getByRole('button', { name: /Hot Fuchsia/ }).click();
      await expect.poll(() => page.evaluate(PRIMARY)).toBe('#b81174');
      await page.getByRole('button', { name: 'Reset' }).click();
      await expect.poll(() => page.evaluate(PRIMARY)).toBe('#bd1f6e');
    }
  });

  test('the bento settings panel hides a card live, and resets', async ({ page }) => {
    await page.goto('/swap');
    await expect(page.getByLabel('You pay')).toBeVisible();
    const toggle = page.getByRole('button', { name: /^Bento/ });
    if (await toggle.count()) {
      await toggle.click();
      const card = page.locator('#features').getByRole('button', { name: 'Flash swaps' });
      await expect(card).toHaveCount(1);
      await page.getByRole('button', { name: 'Hide Flash swaps' }).click();
      await expect(card).toHaveCount(0);
      await page.getByRole('button', { name: 'Reset' }).click();
      await expect(card).toHaveCount(1);
    }
  });

  test('works with reduced motion', async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto('/swap');
    // the 2D dot field (MagicBento's star canvases are aria-hidden too, so match the renderer)
    await expect(page.locator('canvas[data-dot-renderer="2d"]')).toHaveCount(1);
    // no smoother and no reveals: every section heading is there without scrolling to it
    await page.mouse.wheel(0, 3000);
    await expect(page.getByRole('heading', { name: 'Built from the curve up.' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Smart routing' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Explore pools and model fee yield.' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Ready to swap on UNIDEX' })).toBeVisible();
    await context.close();
  });
});

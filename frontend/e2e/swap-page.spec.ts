import { expect, test } from '@playwright/test';

// evaluated in the page: the site's current accent colour
const PRIMARY = "getComputedStyle(document.documentElement).getPropertyValue('--primary').trim()";

test.describe('swap page (swap card + dot shader + features)', () => {
  test('/ redirects to the swap page; the hero card quotes, and the page scrolls to the features and footer', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/');
    await expect(page).toHaveURL(/\/swap$/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    // the dot field loads lazily and runs on WebGL (SwiftShader in headless Chromium)
    await expect(page.locator('canvas[data-dot-renderer="webgl"]')).toHaveCount(1);
    // with no pair in the URL the card shows USDC → WETH
    await page.getByLabel('You pay').fill('50');
    await expect(page.getByLabel('You receive')).not.toHaveValue('', { timeout: 20_000 });

    // the features reveal on scroll (GSAP SplitText): the split headline keeps its accessible name
    const routing = page.getByRole('heading', { name: 'The best of every path, up to three hops' });
    await routing.scrollIntoViewIfNeeded();
    await expect(routing).toBeVisible();

    // the routing feature's CTA sets a multi-hop pair in the URL and returns to the card
    await page.getByRole('button', { name: 'Try a multi-hop swap' }).click();
    await expect(page).toHaveURL(/in=USDC&out=WBTC/);

    await page.getByRole('heading', { name: 'Start trading' }).scrollIntoViewIfNeeded();
    await page.getByRole('link', { name: 'Explore pools' }).last().click();
    await expect(page).toHaveURL(/\/pools$/);
    expect(errors).toEqual([]);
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

  test('works with reduced motion', async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto('/swap');
    await expect(page.locator('canvas[aria-hidden]')).toHaveCount(1);
    await page.mouse.wheel(0, 3000);
    await expect(page.getByRole('heading', { name: /best of every path/ })).toBeVisible();
    await context.close();
  });
});

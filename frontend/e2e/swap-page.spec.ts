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

test.describe('swap page (swap card + dot shader + features)', () => {
  test('/ redirects to the swap page; the hero card quotes, and the page scrolls to the features and footer', async ({ page }) => {
    // the scroll story is long (each feature takes a couple of screens of scrolling): allow for it
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    // "Snap to features" (on by default) glides on to the next feature whenever scrolling stops past
    // one, which would carry the panels away mid-test: step through them with it off (the E2E
    // server is a dev build, so the tuner's saved settings apply)
    await page.addInitScript(() => localStorage.setItem('unidex.shader-settings', JSON.stringify({ snap: false })));
    await page.goto('/');
    await expect(page).toHaveURL(/\/swap$/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    // the dot field loads lazily and runs on WebGL (SwiftShader in headless Chromium)
    await expect(page.locator('canvas[data-dot-renderer="webgl"]')).toHaveCount(1);
    // with no pair in the URL the card shows USDC → WETH
    await page.getByLabel('You pay').fill('50');
    await expect(page.getByLabel('You receive')).not.toHaveValue('', { timeout: 20_000 });

    // the features play out in a pinned, scroll-scrubbed stage (each panel is hidden until its turn),
    // so scroll down in steps until the routing panel has fully arrived: its split headline keeps its
    // name, and its CTA (the last part to fade in) shows
    const routing = page.getByRole('heading', { name: 'Smart routing' });
    const multiHop = page.getByRole('button', { name: 'Try a multi-hop swap' });
    // the CTA's row fades and slides in last, scrubbed with the scroll: wait until it is all the way in
    const multiHopRow = page.locator('[data-dot-section="routing"] [data-part="cta"]');
    await page.mouse.move(400, 300);
    await expect(async () => {
      await page.mouse.wheel(0, 400);
      await expect(routing).toBeVisible({ timeout: 1_500 });
      await expect(multiHopRow).toHaveCSS('opacity', '1', { timeout: 3_000 });
    }).toPass({ timeout: 60_000 });
    await page.waitForFunction(SETTLED, undefined, { timeout: 15_000 });

    // the routing feature's CTA sets a multi-hop pair in the URL and returns to the card
    await clickInPlace(page, multiHop);
    await expect(page).toHaveURL(/in=USDC&out=WBTC/);

    // the closing panel is the end of the stage: jump to the bottom of the page
    await page.evaluate('window.scrollTo(0, document.documentElement.scrollHeight)');
    await expect(page.getByRole('heading', { name: 'Ready to swap on open curve math?' })).toBeVisible({ timeout: 15_000 });
    // ScrollSmoother eases the view after the jump: click once it has caught up with the scroll
    await page.waitForFunction(SETTLED, undefined, { timeout: 15_000 });
    await clickInPlace(page, page.getByRole('link', { name: 'Get Test Tokens', exact: true }));
    await expect(page).toHaveURL(/\/faucet$/);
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
    // no pinned stage: the features are plain stacked sections, all of them visible
    await page.mouse.wheel(0, 3000);
    await expect(page.getByRole('heading', { name: 'Smart routing' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Ready to swap on open curve math?' })).toBeVisible();
    await context.close();
  });
});

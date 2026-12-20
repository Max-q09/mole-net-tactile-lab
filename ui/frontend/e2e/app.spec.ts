import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const ROUTES = ['/', '/nose', '/lab', '/pruning', '/results', '/method', '/bio-inspiration'];
const VIEWPORTS = [360, 768, 1024, 1440];
const LIMITATION_TEXT =
  'The simulator treats objects and rays as rigid, so it cannot capture real soft bending. Results show the layout idea works, not that a physical sensor would match exactly. Accuracy targets in this project are starting guesses and should be adjusted after the first run.';

test.describe('Mole-Net Lab E2E, Accessibility, and Responsiveness', () => {
  for (const theme of ['dark', 'light'] as const) {
    test(`all 7 routes pass axe-core serious/critical checks in ${theme} theme`, async ({ page }) => {
      const errors: string[] = [];
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(msg.text());
      });
      page.on('pageerror', (err) => errors.push(err.message));

      await page.addInitScript((t) => {
        window.localStorage.setItem('molenet-theme', t);
      }, theme);

      for (const route of ROUTES) {
        await page.goto(route);
        await page.waitForSelector('h1');
        // Wait briefly for initial data queries to settle
        await page.waitForTimeout(400);

        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
          .analyze();

        const severe = results.violations.filter(
          (v) => v.impact === 'serious' || v.impact === 'critical',
        );
        expect(severe, `Axe violations on ${route} (${theme}): ${JSON.stringify(severe)}`).toEqual([]);
      }

      expect(errors, `Console/page errors: ${errors.join('; ')}`).toEqual([]);
    });
  }

  test('no horizontal page scroll at widths 360, 768, 1024, 1440 px', async ({ page }) => {
    for (const width of VIEWPORTS) {
      await page.setViewportSize({ width, height: 800 });
      for (const route of ROUTES) {
        await page.goto(route);
        await page.waitForSelector('h1');
        await page.waitForTimeout(250);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth,
        );
        expect(overflow, `Horizontal scroll detected on ${route} at ${width}px`).toBe(false);
      }
    }
  });

  test('full user flow across Overview -> Lab -> Pruning -> Results -> Method', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });

    // 1. Overview
    await page.goto('/');
    await expect(page.getByText('Live', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Open Touch Lab' }).first().click();
    await expect(page).toHaveURL(/\/lab/);

    // 2. Touch Lab: pick sphere -> press Touch -> verify result card
    await page.getByRole('radio', { name: 'sphere' }).click();
    await page.getByRole('button', { name: 'Touch' }).first().click();
    await expect(page.getByText(/Touched \d+ of \d+ sensors/)).toBeVisible();

    // Switch to Uniform & enable Compare layouts
    await page.getByRole('radio', { name: 'Uniform' }).click();
    await page.getByRole('switch', { name: 'Compare layouts' }).click();
    await expect(page.getByText('Same touch, three layouts')).toBeVisible();

    // 3. Pruning Studio: set slider to 40
    await page.goto('/pruning');
    const slider = page.getByRole('slider', { name: 'Active sensors' });
    await slider.fill('40');
    await expect(page.getByText(/40 sensors · .* validation/)).toBeVisible();

    // 4. Results: toggle table
    await page.goto('/results');
    await page.getByRole('switch', { name: 'View as table' }).click();
    await expect(page.getByText('Pooled').first()).toBeVisible();

    // 5. Method: verbatim limitation text
    await page.goto('/method');
    await expect(page.getByText(LIMITATION_TEXT)).toBeVisible();
  });

  test('real prey-capture images load at mobile and desktop widths', async ({ page }) => {
    for (const width of [360, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/bio-inspiration');
      const sequence = page.getByRole('list', { name: 'Real prey-capture sequence' });
      const photos = sequence.getByRole('img');
      await expect(photos).toHaveCount(4);
      for (const photo of await photos.all()) {
        await photo.scrollIntoViewIfNeeded();
        await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
      }
      await expect(page.locator('video')).toHaveCount(0);
    }
  });

  test('offline state shown when backend health check fails', async ({ page }) => {
    await page.route('**/api/health', (route) => route.abort());
    await page.goto('/');
    await expect(page.getByText('The Mole-Net backend is not running.')).toBeVisible();
    await expect(page.getByText(/uvicorn ui\.backend\.app:create_app/)).toBeVisible();
  });
});

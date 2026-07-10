import { test, expect } from '@playwright/test';

/**
 * Smoke test for the parts of the UI that render without a live backend.
 * The transfer wizard, dashboard, and history pages all require an
 * authenticated session backed by the NestJS API + Postgres, so they're
 * covered by manual/staging verification rather than here — see
 * docs/DEVELOPMENT.md for the full end-to-end test plan once credentials
 * are configured.
 */
test.describe('Landing page', () => {
  test('renders the hero and links to the connect flow', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByRole('heading', { name: /move your playlists anywhere/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /get started free/i })).toBeVisible();

    await page.getByRole('link', { name: /get started free/i }).click();
    await expect(page).toHaveURL(/\/connect$/);
    await expect(page.getByRole('heading', { name: /connect your accounts/i })).toBeVisible();
  });

  test('lists every implemented platform on the connect page', async ({ page }) => {
    await page.goto('/connect');
    await expect(page.getByText('Spotify')).toBeVisible();
    await expect(page.getByText('Apple Music')).toBeVisible();
    await expect(page.getByText('YouTube Music')).toBeVisible();
  });
});

import { expect, test, type Page } from '@playwright/test';

const uniqueEmail = () => `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@test.local`;

async function signUp(page: Page, name = 'Asha Menon') {
  await page.goto('/signup');
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Email').fill(uniqueEmail());
  await page.getByRole('textbox', { name: 'Password' }).fill('password123');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL('/');
}

const ballsInFeed = (page: Page) => page.getByRole('region', { name: 'Ball by ball' }).getByRole('img', { name: /^Ball / });

test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => {
    throw error;
  });
});

test('the score moves on its own, without a reload', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('score')).toHaveText(/^\d+\/\d+$/);
  await expect(page.getByRole('status').filter({ hasText: /^Live/ })).toBeVisible();
  const newest = page.getByRole('region', { name: 'Latest commentary' }).getByRole('listitem').first();
  const before = await newest.innerText();
  await expect(newest).not.toHaveText(before, { timeout: 8000 });
});

test('a new fan can sign up, predict, chat and be moderated', async ({ page }) => {
  await signUp(page);

  await page.goto('/match/demo/predictions');
  // The over can turn at any step, which clears the choice, so try again until the server has saved one.
  const saved = page.getByText('You said 6-10').first();
  await expect(async () => {
    if (await saved.isVisible()) return;
    await page.getByRole('radio', { name: /6-10/ }).click({ timeout: 3000 });
    await page.getByRole('button', { name: 'Submit prediction' }).click({ timeout: 3000 });
    await expect(saved).toBeVisible({ timeout: 3000 });
  }).toPass();

  await page.goto('/match/demo/fan-zone');
  const message = `Cracking match ${Date.now()}`;
  await page.getByLabel('Your message').fill(message);
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByRole('log', { name: 'Chat messages' }).getByText(message)).toHaveCount(1);
  await page.getByLabel('Your message').fill('I will kill you');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByText(/blocked because it breaks the fan chat rules/)).toBeVisible();
});

test('chat reaches another fan live', async ({ page, browser, baseURL }) => {
  const other = await (await browser.newContext({ baseURL })).newPage();
  await other.goto('/match/demo/fan-zone');
  await expect(other.getByRole('status').filter({ hasText: /^Live/ })).toBeVisible();
  await signUp(page, 'Ravi');
  await page.goto('/match/demo/fan-zone');
  const message = `Hello from the stands ${Date.now()}`;
  await page.getByLabel('Your message').fill(message);
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(other.getByText(message)).toBeVisible();
});

test('Krik AI answers from the match and admits what it does not know', async ({ page }) => {
  await page.goto('/krik-ai');
  await expect(page.getByLabel('Your question')).toHaveCount(0);
  await signUp(page);
  await page.goto('/krik-ai');
  await page.getByRole('button', { name: 'What is the current run rate?' }).click();
  await expect(page.getByText(/current run rate is [\d.]+/)).toBeVisible();
  await page.getByLabel('Your question').fill('What is the weather like in Mumbai?');
  await page.getByRole('button', { name: 'Ask question' }).click();
  await expect(page.getByText("I don't have enough verified match data to answer that yet.")).toBeVisible();
});

test('a dropped connection catches up on every missed ball', async ({ page, context }) => {
  await page.goto('/match/demo/commentary');
  await expect(page.getByRole('status').filter({ hasText: /^Live/ })).toBeVisible();
  await expect.poll(() => ballsInFeed(page).count()).toBeGreaterThan(5);
  await context.setOffline(true);
  await expect(page.getByRole('status').filter({ hasText: 'Offline' })).toBeVisible();
  const before = await ballsInFeed(page).count();
  await page.waitForTimeout(8000);
  await context.setOffline(false);
  await expect(page.getByRole('status').filter({ hasText: /^Live/ })).toBeVisible({ timeout: 15_000 });
  await expect.poll(() => ballsInFeed(page).count()).toBeGreaterThanOrEqual(before + 3);
});

test('the last score is available offline and labelled as saved', async ({ page, context }) => {
  await page.goto('/match/demo/scorecard');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  // The first visit installs the worker; the second passes through it and fills the cache.
  await page.reload();
  await expect(page.getByTestId('score')).toBeVisible();
  await page.goto('/');
  await expect(page.getByTestId('score')).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByTestId('score')).toHaveText(/^\d+\/\d+$/);
  await expect(page.getByText(/^Saved/)).toBeVisible();
});

test('every section is reachable by keyboard and has content', async ({ page }) => {
  await page.goto('/match/demo');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  for (const [tab, region] of [['Commentary', 'Ball by ball'], ['Scorecard', /scorecard$/], ['Predictions', 'Predict the next over'], ['Leaderboard', 'Prediction leaderboard'], ['Fan zone', 'Fan chat']] as const) {
    const link = page.getByRole('navigation', { name: 'Match sections' }).getByRole('link', { name: tab });
    await link.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('region', { name: region }).first()).toBeVisible();
  }
});

// QT notes (questions shown in the note only), marking verses as read (faint background) and the reading chart.
import { expect, test } from '@playwright/test';
import ko from '../../src/i18n/ko.json' with { type: 'json' };
import { openAction, selectWithChecks } from '../helpers/flow';
import { nav } from '../helpers/menu';
import { blockExternalRequests } from '../helpers/network';
import { noHorizontalScroll, skipWizard, smallTargets } from '../helpers/ui';

test.use({ serviceWorkers: 'block' });

test('QT questions show only in the note: two common and one from the passage', async ({ page }) => {
  await selectWithChecks(page, '요 3', [16]);
  await page.getByTestId('action-more').click();
  await expect(page.getByTestId('action-panel')).toBeVisible();
  await expect(page.getByTestId('action-panel')).not.toContainText(ko.qt.common_1);
  await openAction(page, 'qt_note');
  await expect(page.getByTestId('qt-note-passage')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('heading', { name: ko.qt.title })).toBeVisible();
  await expect(page.locator('label', { hasText: ko.qt.common_1 })).toBeVisible();
  await expect(page.locator('label', { hasText: ko.qt.common_2 })).toBeVisible();
  await expect(page.locator('label', { hasText: ko.qt.themes.love.question })).toBeVisible();
  // A passage with no theme word gets the general passage question.
  await selectWithChecks(page, '창 1', [1]);
  await openAction(page, 'qt_note');
  await expect(page.locator('label', { hasText: ko.qt.fallback.replace('{ref}', '창 1:1') })).toBeVisible({ timeout: 20_000 });
});

test('mark as read → faint background that survives a reload → reading chart → clear', async ({ page, baseURL }) => {
  const external = await blockExternalRequests(page, new URL(baseURL!).origin);
  await skipWizard(page);
  await selectWithChecks(page, '요 3', [16, 17]);
  await page.getByTestId('action-mark-read').click();
  await expect(page.getByTestId('action-bar')).toHaveCount(0);
  await expect(page.locator('[data-verse="16"]')).toHaveClass(/verse--read/);
  await expect(page.locator('[data-verse="17"]')).toHaveClass(/verse--read/);
  await expect(page.locator('[data-verse="18"]')).not.toHaveClass(/verse--read/);
  await page.reload();
  await expect(page.locator('[data-verse="16"]')).toHaveClass(/verse--read/, { timeout: 20_000 });

  await nav(page, 'reading');
  await expect(page.getByTestId('reading')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('reading-summary')).toContainText(ko.reading.summary.split('{read}')[0] + '2 /');
  await expect(page.getByTestId('reading-empty')).toHaveCount(0);
  await page.getByTestId('reading-book-43').click();
  await expect(page.getByTestId('reading-book-43')).toContainText('2 /');
  await expect(page.getByTestId('reading-ch-3')).toHaveClass(/reading__ch--partial/);
  await expect(page.getByTestId('reading-ch-4')).not.toHaveClass(/reading__ch--partial|reading__ch--full/);
  await noHorizontalScroll(page);
  expect(await smallTargets(page)).toEqual([]);
  await page.getByTestId('reading-ch-3').click();
  await expect(page.getByTestId('chapter-title')).toHaveText('요한복음 3장', { timeout: 20_000 });

  await page.goBack();
  await page.getByTestId('reading-book-43').click();
  await page.getByTestId('reading-clear').click();
  await page.getByTestId('reading-clear-yes').click();
  await expect(page.getByTestId('reading-empty')).toBeVisible();
  expect(external).toEqual([]);
});

test('QT note: write from the selection, save (encrypted), find it in the list, edit, delete', async ({ page, baseURL }) => {
  const external = await blockExternalRequests(page, new URL(baseURL!).origin);
  await skipWizard(page);
  await selectWithChecks(page, '요 3', [16]);
  await openAction(page, 'qt_note');
  await expect(page).toHaveURL(/#\/qt-note\?ref=JHN\+3%3A16/);
  await expect(page.getByTestId('qt-note-ref')).toContainText('요한복음 3:16', { timeout: 20_000 });
  await expect(page.getByTestId('qt-note-passage')).toContainText('하나님이 세상을');
  await expect(page.locator('label', { hasText: ko.qt.common_1 })).toBeVisible();
  await expect(page.locator('label', { hasText: ko.qt.themes.love.question })).toBeVisible();

  // Nothing written yet: saving is refused with a hint.
  await page.getByTestId('qt-note-save').click();
  await expect(page.getByTestId('qt-note-status')).toHaveText(ko.qt_note.empty);
  await page.getByTestId('qt-note-answer-1').fill('ZQX 사랑의 말씀');
  await page.getByTestId('qt-note-text').fill('감사 기도');
  await page.getByTestId('qt-note-save').click();
  await expect(page.getByTestId('qt-note-status')).toHaveText(ko.qt_note.saved);
  await noHorizontalScroll(page);
  expect(await smallTargets(page)).toEqual([]);

  // Stored encrypted: the answer is not in IndexedDB as plain text.
  const plain = await page.evaluate(
    () =>
      new Promise<string>((resolve) => {
        const r = indexedDB.open('open_sermon');
        r.onsuccess = () => {
          const g = r.result.transaction('qt_note').objectStore('qt_note').getAll();
          g.onsuccess = () => resolve(JSON.stringify(g.result));
        };
      }),
  );
  expect(plain).toContain('JHN 3:16');
  expect(plain).not.toContain('ZQX');

  await nav(page, 'qt-notes');
  await expect(page.getByTestId('qt-note-item')).toHaveCount(1, { timeout: 20_000 });
  await expect(page.getByTestId('qt-note-item')).toContainText('ZQX 사랑의 말씀');
  await page.getByTestId('qt-note-open').click();
  await expect(page.getByTestId('qt-note-answer-1')).toHaveValue('ZQX 사랑의 말씀', { timeout: 20_000 });
  await expect(page.getByTestId('qt-note-save')).toBeDisabled();
  await page.getByTestId('qt-note-answer-2').fill('오늘 순종할 일');
  await page.getByTestId('qt-note-save').click();
  await expect(page.getByTestId('qt-note-status')).toHaveText(ko.qt_note.saved);

  await page.getByTestId('qt-note-delete').click();
  await page.getByTestId('qt-note-delete-yes').click();
  await expect(page.getByTestId('qt-note-empty')).toBeVisible({ timeout: 20_000 });
  expect(external).toEqual([]);
});

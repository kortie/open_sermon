// Layout helpers: the menu opens from the floating button; the reader toolbar has book / chapter
// dropdowns.
import { expect, type Page } from '@playwright/test';

/** Open the side menu and go to a menu item (home, read, sermons, settings, about). */
export async function nav(page: Page, name: 'home' | 'read' | 'reading' | 'qt-notes' | 'sermons' | 'settings' | 'about') {
  await page.getByTestId('menu-open').click();
  await page.getByTestId(`nav-${name}`).click();
  await expect(page.getByTestId('menu')).toHaveCount(0);
}

/** Open a passage in the reader by its URL (e.g. "요 3:16", "창 50"). */
export async function goRef(page: Page, ref: string) {
  await page.goto(`/#/read?ref=${encodeURIComponent(ref)}`);
  await expect(page.getByTestId('chapter-title')).toBeVisible({ timeout: 20_000 });
}

/** Choose book → chapter with the reader toolbar's dropdowns (there is no verse list). */
export async function pickPassage(page: Page, book: number, chapter: number) {
  await expect(page.getByTestId('picker-book')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('picker-book').click();
  await page.getByTestId(`pick-book-${book}`).click();
  // Choosing a book opens the chapter list.
  await page.getByTestId(`pick-chapter-${chapter}`).click();
  await expect(page.getByTestId('picker-panel')).toHaveCount(0);
}

/** Choose the reading bible in the reader's toolbar. */
export async function chooseReaderBible(page: Page, value: string) {
  await page.getByTestId('reader-bible-toggle').click();
  await page.getByTestId('reader-bible').locator(`[data-value="${value}"]`).click();
  await expect(page.getByTestId('reader-bible-panel')).toHaveCount(0);
}

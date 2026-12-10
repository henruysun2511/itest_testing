import { expect, type Page } from '@playwright/test';

/** Ant Design's virtual list exposes hidden accessibility options. Click the
 * actual visible list item and never force-click the hidden proxy element. */
export async function selectAntOption(page: Page, label: string | RegExp) {
  const dropdown = page.locator('.ant-select-dropdown:visible');
  const options = dropdown.locator('.ant-select-item-option:not(.ant-select-item-option-disabled):visible');
  const target = options.filter({has: page.getByText(label, {exact: typeof label === 'string'})});
  await expect(target, 'Expected one visible dropdown option: ' + label).toHaveCount(1, {timeout: 20000});
  await target.scrollIntoViewIfNeeded();
  // Ant Design virtualizes its menu; a normal actionability click can lose the
  // option while the list updates its active item. Click the verified visible
  // option directly so React handles the same click event without a stale hit test.
  await target.evaluate((option) => (option as HTMLElement).click());
}

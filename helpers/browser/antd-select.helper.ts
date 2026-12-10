import { expect, type Page } from '@playwright/test';

/** Ant Design's virtual list exposes hidden accessibility options. Click the
 * actual visible list item and never force-click the hidden proxy element. */
export async function selectAntOption(page: Page, label: string | RegExp) {
  // During Ant Design's exit animation, the previous popup can remain visible
  // briefly. The most recently opened visible popup owns the active selection.
  const dropdown = page.locator('.ant-select-dropdown:visible').last();
  const options = dropdown.locator('.ant-select-item-option:not(.ant-select-item-option-disabled):visible');
  const target = options.filter({has: page.getByText(label, {exact: typeof label === 'string'})});
  await expect(target, 'Expected one visible dropdown option: ' + label).toHaveCount(1, {timeout: 20000});
  // Ant Design can replace a virtual option between the count check and action.
  // Locator.click re-resolves it and waits for the refreshed option to stabilize.
  await target.click({ timeout: 10000 });
}

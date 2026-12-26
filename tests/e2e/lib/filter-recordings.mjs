/** Narrows the Contributors list by one of its pills, on a screen wide enough for its menus. */
export async function filterRecordings(page, filter, choice) {
  await page.getByRole('button', { name: new RegExp(`^${filter}: `) }).click();
  await page.getByRole('menuitemradio', { name: choice, exact: true }).click();
}

/** What an end of the route is on its details: its choice's value, '' while it has none. */
export const endValue = (page, field) => page.getByTestId(field).evaluate((el) => el.value);

/** The place an end's field shows. */
export const endName = async (page, field) => (await page.getByTestId(field).innerText()).trim();

/** Opens the places an end is picked from, and picks the one of this name by the list's search. */
export async function pickEnd(page, field, name) {
  await page.getByTestId(field).click();
  const list = page.getByTestId('end-chooser');
  await list.getByRole('textbox', { name: 'Place' }).fill(name);
  await list
    .getByRole('button')
    .filter({ has: page.getByText(name, { exact: true }) })
    .first()
    .click();
  await list.waitFor({ state: 'detached', timeout: 5000 });
}

/** Asks for a new place at an end of the line, from its places when they are open already. */
export async function newPlaceAt(page, field) {
  const list = page.getByTestId('end-chooser');
  if ((await list.count()) === 0) await page.getByTestId(field).click();
  await list.getByRole('button', { name: 'New place here' }).click();
}

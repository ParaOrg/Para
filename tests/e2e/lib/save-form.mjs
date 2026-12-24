// The Save form and the Saved card, as a contributor uses them: each thing that may be said of a
// recording is written on a sheet of its own, and a save ends on the recording's card. Shared by
// the suites that end a ride: contribute, contribute-offline, upload and contributions-preview.

/** Pause, then Finish: how a recording ends and opens the Save form. */
export const finishRecording = async (page) => {
  const pause = page.getByRole('button', { name: 'Pause', exact: true });
  const finish = page.getByRole('button', { name: 'Finish', exact: true });
  // The recording screen is a chunk of its own: neither is there until it comes.
  await pause.or(finish).waitFor();
  if (await pause.count()) await pause.click();
  await finish.click();
};

/** A row of the form opened, `fill` given its sheet, then Done. */
const onSheet = async (page, row, name, fill) => {
  await page.getByRole('button', { name: row }).click();
  const sheet = page.getByRole('dialog', { name });
  await fill(sheet);
  await sheet.getByRole('button', { name: 'Done' }).click();
  await sheet.waitFor({ state: 'detached' });
};

/** The ends' row: "Start and end" while neither has a name, then the names, "Tap to change." */
export const NAMES_ROW = /^Start and end|Tap to change\.$/;

/** The ends' names, typed; an end left out keeps the name it has. */
export const nameEnds = (page, { start, end }) =>
  onSheet(page, NAMES_ROW, 'Start and end', async (sheet) => {
    if (start !== undefined) await sheet.getByLabel('Start point name').fill(start);
    if (end !== undefined) await sheet.getByLabel('End point name').fill(end);
  });

/** The fare, typed. */
export const payFare = (page, pesos) =>
  onSheet(page, /^Fare/, 'Fare', (sheet) =>
    sheet.getByLabel('What you paid, in pesos').fill(pesos),
  );

/** The description, typed. */
export const describe = (page, words) =>
  onSheet(page, /^Description/, 'Description', (sheet) => sheet.getByRole('textbox').fill(words));

/** What was ridden, picked: the sheet closes at the pick. */
export const pickRide = async (page, ride) => {
  await page.getByRole('button', { name: /^What did you ride/ }).click();
  await page.getByRole('radio', { name: ride, exact: true }).click();
};

/** The Saved card's heading, which says the recording is kept. */
export const savedHeading = (page) => page.getByRole('heading', { name: 'Saved', exact: true });

/** Save recording on the form, up to the Saved card in Start's place. */
export const saveRecording = async (page, { timeout = 10000 } = {}) => {
  await page.getByRole('button', { name: 'Save recording' }).click();
  await savedHeading(page).waitFor({ timeout });
};

/** Done on the Saved card: back on Start. */
export const closeSavedCard = async (page) => {
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await page.getByRole('button', { name: 'Start Tracking' }).waitFor();
};

/** Finish, then Discard and its question's yes: how a recording is thrown away. */
export const discardRecording = async (page) => {
  await finishRecording(page);
  await page.getByRole('button', { name: 'Discard', exact: true }).click();
  await page.getByRole('button', { name: 'Discard recording' }).click();
  await page.getByRole('button', { name: 'Start Tracking' }).waitFor();
};

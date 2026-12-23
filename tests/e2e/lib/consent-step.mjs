// The consent step as a person new to Para meets it before their first ride: read, tick 18 or
// older, Agree. The suites whose accounts are made on the page go through it on their way to Start.

export const consentStep = (page) =>
  page.getByRole('heading', { level: 1, name: 'Before you record' });

/** Waits for the step, agrees with neither free choice ticked, and waits for Start. */
export async function agreeToConsent(page) {
  await consentStep(page).waitFor({ timeout: 15000 });
  await page.getByRole('checkbox', { name: 'I am 18 or older' }).check();
  await page.getByRole('button', { name: 'Agree', exact: true }).click();
  await page.getByRole('button', { name: 'Start Tracking' }).waitFor({ timeout: 15000 });
}

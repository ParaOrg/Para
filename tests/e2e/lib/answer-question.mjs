/**
 * Answers the studio's own yes-or-no dialog (ConfirmDialog) by the button named, and gives back
 * what it asked, its title and its detail as one line. Throws when nothing is asked.
 */
export async function answerQuestion(page, answer, whileOpen = () => {}) {
  const question = page.getByTestId('confirm-dialog');
  await question.waitFor({ timeout: 10000 });
  const asked = (await question.locator('h2, p').allInnerTexts()).join(' ');
  await whileOpen();
  await question.getByRole('button', { name: answer, exact: true }).click();
  await question.waitFor({ state: 'detached', timeout: 5000 });
  return asked;
}

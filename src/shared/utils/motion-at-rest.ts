/**
 * Resolves once no CSS transition runs in `root`: a window or a menu that arrives with motion is in
 * its place, and can be measured. For the stories; a spinner, which never ends, is not waited for.
 */
export async function motionAtRest(root: Element): Promise<void> {
  const running = root
    .getAnimations({ subtree: true })
    .filter((animation) => animation instanceof CSSTransition);
  await Promise.allSettled(running.map((animation) => animation.finished));
}

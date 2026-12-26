import { useEffect } from 'react';
import { createRoot } from 'react-dom/client';

function Probe({ onRun }: { onRun: () => void }) {
  useEffect(onRun, [onRun]);
  return null;
}

/**
 * Resolves once the effects of whatever React has drawn so far have run. React runs waiting
 * effects before it draws anything else, on any root, so a probe drawn now on a root of its own
 * has its effect run after them.
 */
export async function effectsHaveRun(): Promise<void> {
  const root = createRoot(document.createElement('div'));
  await new Promise<void>((resolve) => {
    root.render(<Probe onRun={resolve} />);
  });
  root.unmount();
}

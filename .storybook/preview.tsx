import type { Preview } from '@storybook/react-vite';

import { effectsHaveRun } from './effects-have-run';

import './preview.css';

const preview: Preview = {
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
  },
  // React's own mount (@storybook/react), and then the wait for the story's effects. A built
  // Storybook has no act(), so its mount is over once the story is drawn, and a play could press a
  // key or look for the focus before the effect that listens for it had run.
  mount: (context) => async (ui) => {
    if (ui != null) context.originalStoryFn = () => ui;
    await context.renderToCanvas();
    await effectsHaveRun();
    return context.canvas;
  },
};

export default preview;

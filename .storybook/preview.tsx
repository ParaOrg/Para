import type { Preview } from '@storybook/react-vite';

import { motionAtRest } from '@/shared/utils/motion-at-rest';

import { effectsHaveRun } from './effects-have-run';

import './preview.css';

/** The studio's stories, and any that asks for its look: they wear what studio/index.html does. */
const STUDIO_TITLE = /^(Features|App)\/Studio\//;

const preview: Preview = {
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
  },
  beforeEach: ({ title, parameters }) => {
    if (!STUDIO_TITLE.test(title) && parameters.app !== 'studio') return;
    document.documentElement.dataset.app = 'studio';
    return () => {
      delete document.documentElement.dataset.app;
    };
  },
  // React's own mount (@storybook/react), and then the wait for the story's effects. A built
  // Storybook has no act(), so its mount is over once the story is drawn, and a play could press a
  // key or look for the focus before the effect that listens for it had run. A window open from the
  // start arrives with motion, so the play waits for that too.
  mount: (context) => async (ui) => {
    if (ui != null) context.originalStoryFn = () => ui;
    await context.renderToCanvas();
    await effectsHaveRun();
    await motionAtRest(document.body);
    return context.canvas;
  },
};

export default preview;

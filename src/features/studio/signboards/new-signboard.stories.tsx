import type { Meta, StoryObj } from '@storybook/react-vite';
import { QueryClientProvider } from '@tanstack/react-query';
import { expect, fn, userEvent, within } from 'storybook/test';

import { createQueryClient } from '@/shared/lib/query-client';

import { NewSignboard } from './new-signboard';
import { SAMPLE_HOTSPOTS, SAMPLE_SIGNBOARDS, sampleSvg } from './signboard-story-data';
import { StoryMapBox } from './story-map-box';
import { signboardFingerprint } from '../data/signboard-fingerprint';
import { cleanedSignboard } from '../data/signboard-upload';

const svgFile = (top: string, under: string) =>
  new File([sampleSvg(top, under)], 'board.svg', { type: 'image/svg+xml' });

const pick = (canvas: ReturnType<typeof within>, file: File) =>
  userEvent.upload(canvas.getByTestId('new-signboard-file'), file, {
    applyAccept: false,
  });

const meta = {
  title: 'Features/Studio/NewSignboard',
  component: NewSignboard,
  // Nothing it sends is answered: a story has no database.
  decorators: [
    (Story, ctx) => (
      <QueryClientProvider client={createQueryClient()}>
        <StoryMapBox isPhone={ctx.parameters.phone === true}>
          <Story />
        </StoryMapBox>
      </QueryClientProvider>
    ),
  ],
  args: {
    signboards: SAMPLE_SIGNBOARDS,
    hotspots: SAMPLE_HOTSPOTS,
    map: null,
    canPickOnMap: true,
    routesOf: () => 3,
    onSaved: fn(),
    onUse: fn(),
    onBack: fn(),
  },
} satisfies Meta<typeof NewSignboard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const NoPictureYet: Story = {};

export const Picked: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await pick(canvas, svgFile('NAGA', 'CITY'));
    const name = await canvas.findByRole('textbox', { name: 'Name' });
    await expect(name).toBeVisible();
    await userEvent.type(name, 'SM Fairview via Commonwealth');
    await expect(name).toHaveAccessibleDescription('28 of 80 letters');
  },
};
export const PickedPhone: Story = { ...Picked, parameters: { phone: true } };

/** A large file still being read as another is picked: the one picked last is kept. */
export const TwoPicked: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const slow = svgFile('FIRST', 'SLOW');
    const read = Promise.withResolvers<string>();
    slow.text = () => read.promise;
    await pick(canvas, slow);
    await pick(canvas, svgFile('SECOND', 'QUICK'));
    // The picture is beside its name: it has no words of its own to be found by.
    const shown = () =>
      decodeURIComponent(canvasElement.querySelector('img')?.getAttribute('src') ?? '');
    await canvas.findByRole('textbox', { name: 'Name' });
    await expect(shown()).toContain('SECOND');
    read.resolve(sampleSvg('FIRST', 'SLOW'));
    // Cleaning and naming the first one takes a few turns more.
    await new Promise((done) => setTimeout(done, 300));
    await expect(shown()).toContain('SECOND');
  },
};

/** Only an SVG is a signboard's picture. */
export const NotAnSvg: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await pick(canvas, new File(['x'], 'photo.png', { type: 'image/png' }));
    await expect(await canvas.findByRole('alert')).toBeVisible();
  },
};

/** A picture the library already keeps is offered, not kept twice. */
export const SamePicture: Story = {
  loaders: [
    async () => ({
      fingerprint: await signboardFingerprint(await cleanedSignboard(svgFile('FAIRVIEW', 'SM'))),
    }),
  ],
  render: (args, { loaded }) => (
    <NewSignboard
      {...args}
      signboards={[
        { ...SAMPLE_SIGNBOARDS[0], fingerprint: String(loaded.fingerprint) },
        ...SAMPLE_SIGNBOARDS.slice(1),
      ]}
    />
  ),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await pick(canvas, svgFile('FAIRVIEW', 'SM'));
    await expect(await canvas.findByText(/so the same picture isn’t kept twice\.$/)).toBeVisible();
    await userEvent.click(await canvas.findByRole('button', { name: 'Use SM Fairview' }));
    await expect(args.onUse).toHaveBeenCalled();
  },
};

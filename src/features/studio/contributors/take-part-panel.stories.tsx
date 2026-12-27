import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ComponentProps } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { STORY_JEEP } from './contributor-story-data';
import { STORY_JEEP_DETAIL, storyOpened } from './contributor-story-detail';
import { lineOffer } from './line-offer';
import { TakePartPanel } from './take-part-panel';
import { TakenPartStrip } from './taken-part-strip';
import { partOffer, useTakenPart } from './use-taken-part';

const { stretches, way } = storyOpened();
const RIDE = partOffer(lineOffer(STORY_JEEP, stretches));

type TakePartStoryProps = Pick<
  ComponentProps<typeof TakePartPanel>,
  'isStarting' | 'onUse' | 'onCancel'
>;

/** The panel and the strip on one part, as TakingPart has them. */
function TakePartStory(panel: TakePartStoryProps) {
  if (!RIDE) return null;
  return <TakePartOf ride={RIDE} {...panel} />;
}

interface TakePartOfProps extends TakePartStoryProps {
  ride: NonNullable<typeof RIDE>;
}

function TakePartOf({ ride, ...panel }: TakePartOfProps) {
  const taken = useTakenPart(ride, way, STORY_JEEP_DETAIL, panel.isStarting);
  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
      <div className="flex h-160 w-96 shrink-0 flex-col bg-para-surface-raised font-sn-pro">
        <TakePartPanel
          {...panel}
          contribution={STORY_JEEP}
          taken={taken}
          rideName="Ride 1"
          strip={null}
          isPhone={false}
        />
      </div>
      <div className="min-w-0 flex-1 bg-para-surface-raised px-6 py-4">
        <TakenPartStrip taken={taken} isInPanel={false} />
      </div>
    </div>
  );
}

const meta = {
  title: 'Features/Studio/TakePartPanel',
  component: TakePartStory,
  parameters: { layout: 'fullscreen' },
  args: { isStarting: false, onUse: fn(), onCancel: fn() },
} satisfies Meta<typeof TakePartStory>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Its ends typed: the numbers, the handles and the button follow, and a comma counts as a point. */
export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getByRole('heading', { name: 'Take a part' })).toHaveFocus());
    const from = canvas.getByRole('textbox', { name: 'From (km)' });
    await userEvent.clear(from);
    await userEvent.type(from, '2,6{Enter}');
    await expect(canvas.getByRole('slider', { name: /^Start of the part/ })).toHaveAttribute(
      'aria-valuetext',
      '2.6 km',
    );
    await userEvent.click(canvas.getByRole('button', { name: /^Use this part · / }));
    await expect(args.onUse).toHaveBeenCalled();
  },
};

/** An arrow key on a handle moves its end 50 m; Home and End go as far as it may. */
export const HandleByKeyboard: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const start = canvas.getByRole('slider', { name: /^Start of the part/ });
    start.focus();
    await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowLeft}');
    await expect(canvas.getByRole('textbox', { name: 'From (km)' })).toHaveValue('0.05');
    await userEvent.keyboard('{End}');
    // As near the other end as a part may be short.
    await expect(canvas.getByRole('button', { name: 'Use this part · 0.2 km' })).toBeEnabled();
  },
};

/** Something typed that is no distance: the part can't be used, and why is said. Then one past the ride's end. */
export const TypedWrong: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const to = canvas.getByRole('textbox', { name: 'To (km)' });
    await userEvent.clear(to);
    await userEvent.type(to, 'dulo{Enter}');
    await expect(to).toBeInvalid();
    const use = canvas.getByRole('button', { name: /^Use this part/ });
    await expect(use).toBeDisabled();
    await expect(use).toHaveAccessibleDescription(/^To \(km\) is not a distance/);
    await expect(args.onUse).not.toHaveBeenCalled();
    await userEvent.clear(to);
    await userEvent.type(to, '99{Enter}');
    await expect(canvas.getByRole('status')).toHaveTextContent(/^Moved to /);
    await expect(use).toBeEnabled();
  },
};

export const Starting: Story = {
  args: { isStarting: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('textbox', { name: 'From (km)' })).toBeDisabled();
    const start = canvas.getByRole('slider', { name: /^Start of the part/ });
    await expect(start).toHaveAttribute('aria-disabled', 'true');
    start.focus();
    await userEvent.keyboard('{ArrowRight}');
    await expect(start).toHaveAttribute('aria-valuenow', '0');
  },
};

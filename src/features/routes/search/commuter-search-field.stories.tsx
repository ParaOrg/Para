import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type ComponentProps } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';

import { CommuterSearchField } from './commuter-search-field';

/** Keeps the field's value, so it can be typed in and cleared. */
function Controlled(props: ComponentProps<typeof CommuterSearchField>) {
  const [value, setValue] = useState(props.value);
  return (
    <CommuterSearchField
      {...props}
      value={value}
      onChange={(event) => setValue(event.target.value)}
      onClear={() => setValue('')}
    />
  );
}

/** CommuterSearchField (Figma 5385:2732): the field at the top of the commuter's sheet. */
const meta = {
  title: 'Features/Routes/Search/CommuterSearchField',
  component: CommuterSearchField,
  render: (args) => <Controlled {...args} />,
  args: { value: '', onClear: fn() },
  decorators: [
    (Story) => (
      <div className="w-98.25 bg-bg-surface px-4 py-3">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof CommuterSearchField>;

export default meta;
type Story = StoryObj<typeof meta>;

/** State=Rest: the placeholder, named "Search" for a screen reader. */
export const Rest: Story = {
  play: async ({ canvasElement }) => {
    const field = within(canvasElement).getByRole('textbox', { name: 'Search' });
    await expect(field).toHaveAttribute('placeholder', 'Search a place, hintuan or route');
    await expect(within(canvasElement).queryByRole('button', { name: 'Clear search' })).toBeNull();
  },
};

/** State=Focused: the brand-coloured caret, nothing typed yet. */
export const Focused: Story = {
  play: async ({ canvasElement }) => {
    const field = within(canvasElement).getByRole('textbox', { name: 'Search' });
    await userEvent.click(field);
    await expect(field).toHaveFocus();
  },
};

/** State=Typing: the text and ✕, which empties the field and keeps the caret in it. */
export const Typing: Story = {
  args: { value: 'cubao' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const field = canvas.getByRole('textbox', { name: 'Search' });
    await userEvent.click(field);
    await userEvent.click(canvas.getByRole('button', { name: 'Clear search' }));
    await expect(field).toHaveValue('');
    await expect(field).toHaveFocus();
    await userEvent.type(field, 'cubao');
    await expect(canvas.getByRole('button', { name: 'Clear search' })).toBeVisible();
  },
};

/** A query longer than the field: it scrolls within it, the ✕ kept in sight. */
export const LongQuery: Story = {
  args: { value: 'Araneta Center–Cubao LRT-2 station, along Aurora Boulevard, Quezon City' },
  play: async ({ canvasElement }) => {
    const clear = within(canvasElement).getByRole('button', { name: 'Clear search' });
    const box = canvasElement.querySelector('input')?.parentElement?.getBoundingClientRect();
    await expect(clear.getBoundingClientRect().right).toBeLessThanOrEqual(box?.right ?? 0);
  },
};

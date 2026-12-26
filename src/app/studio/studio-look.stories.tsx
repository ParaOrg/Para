import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ReactNode } from 'react';
import { expect, fn } from 'storybook/test';

import { Button } from '@/design-system/primitives/button';
import { IconButton } from '@/design-system/primitives/icon-button';
import { PasswordField } from '@/design-system/primitives/password-field';
import { SelectField } from '@/design-system/primitives/select-field';
import { Switch } from '@/design-system/primitives/switch';
import { TextField } from '@/design-system/primitives/text-field';

/**
 * The parts the studio shares with the commuter and the contributor pages, in its own look
 * (studio.css): the studio file's Parts page, state by state. Their stories under
 * DesignSystem/Primitives show the look the other two pages keep.
 */
const meta = {
  title: 'App/Studio/Look',
  parameters: { layout: 'padded' },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const PlusIcon = (
  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M10 4v12M4 10h12" strokeLinecap="round" />
  </svg>
);

const VOICES = [
  { variant: 'primary', label: 'Save as draft' },
  { variant: 'secondary', label: 'Publish' },
  { variant: 'plain', label: 'Back to map' },
  { variant: 'error', label: 'Delete' },
] as const;

function Row({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-6 font-sn-pro">
      <h2 className="mb-2 text-sm/5 font-medium text-para-text-secondary">{title}</h2>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </section>
  );
}

/** Primary, secondary, quiet and danger; small ones; off, which is a grey of its own. */
export const Buttons: Story = {
  render: () => (
    <>
      <Row title="Button">
        {VOICES.map((voice) => (
          <Button key={voice.variant} {...voice} onClick={fn()} />
        ))}
      </Row>
      <Row title="Small">
        {VOICES.map((voice) => (
          <Button key={voice.variant} {...voice} size="small" onClick={fn()} />
        ))}
        <Button
          variant="secondary"
          size="small"
          label="Add a signboard"
          firstIcon={PlusIcon}
          onClick={fn()}
        />
      </Row>
      <Row title="Off">
        {VOICES.map((voice) => (
          <Button key={voice.variant} {...voice} disabled />
        ))}
      </Row>
      <Row title="Icon button">
        <IconButton icon={PlusIcon} label="Zoom in" onClick={fn()} />
        <IconButton icon={PlusIcon} label="Pressed" aria-pressed onClick={fn()} />
        <IconButton icon={PlusIcon} label="Off" disabled />
        <IconButton icon={PlusIcon} label="New" variant="brand" size="large" onClick={fn()} />
      </Row>
    </>
  ),
};

/** The ring a keyboard gives a button: violet, set off from it. */
export const FocusedButton: Story = {
  render: () => <Button variant="primary" label="Save as draft" onClick={fn()} />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    const button = canvas.getByRole('button', { name: 'Save as draft' });
    await expect(button).toHaveFocus();
    await expect(getComputedStyle(button).outlineOffset).toBe('2px');
  },
};

/** Empty, filled, wrong with its message, and off. */
export const Fields: Story = {
  render: () => (
    <div className="grid max-w-2xl gap-5 font-sn-pro sm:grid-cols-2">
      <TextField label="Ground name" value="" placeholder="SM Fairview" onChange={fn()} />
      <TextField label="Stop name" value="Malaria" onChange={fn()} onClear={fn()} />
      <TextField label="Email" value="ana@" error="That email is not complete." onChange={fn()} />
      <TextField label="Ikot name" value="UP – Ikot" disabled onChange={fn()} />
      <PasswordField label="Password" value="commuter" onChange={fn()} />
      <SelectField label="Transportation mode" value="jeepney" onChange={fn()}>
        <option value="jeepney">Jeepney</option>
      </SelectField>
    </div>
  ),
};

/** The browser's own checkbox and radio in the studio's look, and the switch. */
export const Choices: Story = {
  render: () => (
    <div className="flex flex-col gap-4 font-sn-pro text-sm/5 text-para-text-primary">
      {['checkbox', 'radio'].map((type) => (
        <div key={type} className="flex gap-6">
          <label className="flex items-center gap-2">
            <input type={type} className="size-4" checked={false} onChange={fn()} /> Off
          </label>
          <label className="flex items-center gap-2">
            <input type={type} className="size-4" checked onChange={fn()} /> On
          </label>
          <label className="flex items-center gap-2">
            <input type={type} className="size-4" disabled /> Cannot be chosen
          </label>
        </div>
      ))}
      <div className="flex gap-6">
        <Switch state="rest" label="Off" onClick={fn()} />
        <Switch state="on" label="On" onClick={fn()} />
      </div>
    </div>
  ),
};

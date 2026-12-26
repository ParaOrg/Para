import type { ReactNode } from 'react';

import type { HotspotRow } from '@/features/routes/model/hotspots';

import { SignboardHotspots } from './signboard-hotspots';
import { SignboardNameField } from './signboard-name-field';
import type { SignboardForm } from './use-signboard-form';

interface SignboardFieldsProps {
  form: SignboardForm;
  hotspots: HotspotRow[];
  /** The map is beside the form, to pick a hotspot on too. */
  hasMap: boolean;
  /** Under the fields: the routes that show it. */
  children?: ReactNode;
}

/** A signboard's name and hotspots (Figma 69:1312, 69:1690). Its Save is SignboardFormFoot's. */
export function SignboardFields({ form, hotspots, hasMap, children }: SignboardFieldsProps) {
  return (
    <form
      id={form.id}
      noValidate
      onSubmit={form.handleSubmit}
      className="flex flex-col gap-5 font-sn-pro"
    >
      <SignboardNameField
        value={form.name}
        error={form.isNameMissing ? 'Give the signboard a name.' : null}
        onChange={form.setName}
      />
      <SignboardHotspots
        hotspots={hotspots}
        chosenIds={form.hotspotIds}
        hasMap={hasMap}
        onChange={form.setHotspotIds}
      />
      {children}
    </form>
  );
}

import { useRef, useState } from 'react';

import { signboardFingerprint } from '../data/signboard-fingerprint';
import type { NewSignboardPicture } from '../data/signboard-library-write';
import { cleanedSignboard } from '../data/signboard-upload';
import { pickSvgs } from '../panels/signboard-files';

export interface PickedPicture extends NewSignboardPicture {
  /** The cleaned picture's own address, to show before it is sent. */
  src: string;
}

/**
 * A new signboard's picture, picked or dropped: cleaned, told apart by its fingerprint and named,
 * once, so a save tried again sends the same file. The first of several is taken, and of files picked
 * one after another the last, however long an earlier one takes to read.
 */
export function usePickedPicture() {
  const [picture, setPicture] = useState<PickedPicture | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const picks = useRef(0);
  const pick = async (files: readonly File[]) => {
    const own = ++picks.current;
    const isLast = () => own === picks.current;
    const { svgs, notice } = pickSvgs(files);
    setProblem(notice);
    const file = svgs.at(0);
    if (!file) return;
    try {
      const svg = await cleanedSignboard(file);
      const fingerprint = await signboardFingerprint(svg);
      if (!isLast()) return;
      setPicture({
        fileName: `${crypto.randomUUID()}.svg`,
        svg,
        fingerprint,
        src: `data:image/svg+xml,${encodeURIComponent(svg)}`,
      });
    } catch (error) {
      if (!isLast()) return;
      setPicture(null);
      setProblem(error instanceof Error ? error.message : 'The file could not be read.');
    }
  };
  return { picture, problem, pick };
}

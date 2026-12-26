import { Button } from '@/design-system/primitives/button';

import { PictureBox } from './picture-box';

interface NewPictureBoxProps {
  /** The picture chosen; null before one is. */
  src: string | null;
  /** A file is held over it. */
  isDropTarget: boolean;
  /** Why the last file was not taken. */
  problem: string | null;
  /** Opens the file picker; absent where the page offers it elsewhere. */
  onChoose?: () => void;
}

/** A new signboard's picture, and how to give one: a file chosen, or dropped (Figma 69:1565). */
export function NewPictureBox({ src, isDropTarget, problem, onChoose }: NewPictureBoxProps) {
  return (
    <PictureBox src={src} isDropTarget={isDropTarget}>
      {onChoose && (
        <Button
          variant="secondary"
          size="small"
          label={src ? 'Choose another' : 'Choose an SVG file'}
          onClick={onChoose}
        />
      )}
      {!src && <p className="text-sm/5 text-para-text-secondary">or drop it here, up to 100 kB</p>}
      {problem && (
        <p role="alert" className="text-center text-sm/5 text-para-text-danger">
          {problem}
        </p>
      )}
    </PictureBox>
  );
}

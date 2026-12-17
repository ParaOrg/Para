import { useRef, useState, type DragEvent } from 'react';

interface SignboardDrop {
  isDragging: boolean;
  dropProps: {
    onDragEnter: (e: DragEvent<HTMLElement>) => void;
    onDragOver: (e: DragEvent<HTMLElement>) => void;
    onDragLeave: () => void;
    onDrop: (e: DragEvent<HTMLElement>) => void;
  };
}

const carriesFiles = (e: DragEvent<HTMLElement>) => e.dataTransfer.types.includes('Files');

/**
 * Makes an element a place to drop files on. `isDragging` is true while files are over it; a
 * drop is handed to `onFiles` unless `isDisabled`. Enter and leave fire for every child the
 * pointer crosses, so they are counted rather than read as one on, one off.
 */
export function useSignboardDrop(
  onFiles: (files: File[]) => void,
  isDisabled: boolean,
): SignboardDrop {
  const [isDragging, setIsDragging] = useState(false);
  const depth = useRef(0);

  const end = () => {
    depth.current = 0;
    setIsDragging(false);
  };

  return {
    isDragging: isDragging && !isDisabled,
    dropProps: {
      onDragEnter: (e) => {
        if (!carriesFiles(e)) return;
        e.preventDefault();
        depth.current += 1;
        setIsDragging(true);
      },
      onDragOver: (e) => {
        // Without this the browser refuses the drop.
        if (carriesFiles(e)) e.preventDefault();
      },
      onDragLeave: () => {
        depth.current = Math.max(0, depth.current - 1);
        if (depth.current === 0) setIsDragging(false);
      },
      onDrop: (e) => {
        if (!carriesFiles(e)) return;
        e.preventDefault();
        end();
        if (!isDisabled) onFiles([...e.dataTransfer.files]);
      },
    },
  };
}

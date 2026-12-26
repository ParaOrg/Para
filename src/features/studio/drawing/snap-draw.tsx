import type { ReactNode } from 'react';

import { cn } from '@/shared/utils/cn';

import { DrawIcon, MoveIcon, SnapIcon } from './draw-toolbar-icons';
import { StripTool } from './strip-tool';
import type { Drawing } from './use-drawing';

interface SnapDrawProps {
  draw: Pick<Drawing, 'moving' | 'freehand' | 'setMoving' | 'setFreehand'>;
}

/** The three tools: Move selects and drags, Snap and Draw add points. */
type Tool = 'move' | 'snap' | 'draw';

const TOOLS: readonly { tool: Tool; label: string; what: string; key: string; icon: ReactNode }[] =
  [
    {
      tool: 'move',
      label: 'Move',
      what: 'Move points and stretches',
      key: 'V',
      icon: <MoveIcon />,
    },
    {
      tool: 'snap',
      label: 'Snap',
      what: 'New stretches follow the streets',
      key: 'S',
      icon: <SnapIcon />,
    },
    {
      tool: 'draw',
      label: 'Draw',
      what: 'New stretches go straight; click and drag for a curve',
      key: 'D',
      icon: <DrawIcon />,
    },
  ];

/**
 * Move | Snap | Draw, the strip's tools (Figma 5448:3118): what a click on the map does. Move
 * selects and drags points, handles and the line, and never adds a point; a saved line opened to
 * edit starts in it, and Done picks it. Snap adds points whose stretches follow the streets, Draw
 * ones that go straight from point to point. V, S and D pick them, F flips Snap and Draw; a
 * stretch already drawn is turned from its point's card, or with a shift-click.
 */
export function SnapDraw({ draw }: SnapDrawProps) {
  const picked: Tool = draw.moving ? 'move' : draw.freehand ? 'draw' : 'snap';
  const pick: Record<Tool, () => void> = {
    move: () => draw.setMoving(true),
    snap: () => draw.setFreehand(false),
    draw: () => draw.setFreehand(true),
  };
  return (
    <div data-testid="snap-draw" role="group" aria-label="Tool" className="flex gap-1">
      {TOOLS.map(({ tool, label, what, key, icon }) => (
        <StripTool key={tool} what={what} keys={[key]}>
          {(tooltipId) => (
            <button
              type="button"
              aria-pressed={picked === tool}
              aria-describedby={tooltipId}
              aria-keyshortcuts={key}
              onClick={pick[tool]}
              className={cn(
                'flex items-center gap-1 rounded-lg px-2 py-1.5 font-sn-pro text-sm/5 font-medium transition-colors',
                picked === tool
                  ? 'bg-para-action-primary text-para-text-on-action'
                  : 'text-para-text-primary hover:bg-para-surface-hover',
              )}
            >
              {icon}
              {label}
            </button>
          )}
        </StripTool>
      ))}
    </div>
  );
}

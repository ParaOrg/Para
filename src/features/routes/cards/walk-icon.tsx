/**
 * Temaki's pedestrian (CC0 1.0, https://github.com/rapideditor/temaki, `icons/pedestrian.svg`,
 * its path as published) in currentColor, so it takes the words' colour beside it: before
 * "Walk … to board" on Go here's option rows and on its trip's two walk steps (open question 9).
 * At 20, the trip card's step icons' size, until the owner draws its size and colour. Decoration:
 * the words beside it say the walk.
 */
export function WalkIcon() {
  return (
    <svg viewBox="0 0 15 15" fill="currentColor" aria-hidden className="size-5 shrink-0">
      <path d="M9.38 1.96C9.38 2.76 8.68 3.42 7.81 3.42C6.95 3.42 6.25 2.76 6.25 1.96C6.25 1.15 6.95 0.5 7.81 0.5C8.68 0.5 9.38 1.15 9.38 1.96zM6.25 4L6.88 4L7.19 4L12.5 7.79L12.5 8.67L11.88 8.67L8.75 6.41L8.75 8.67L10 11L11.25 13.92L10.63 14.5L10 14.5L8.75 11.58L6.25 8.08L6.25 5.37L4.69 6.63L3.44 8.67L2.5 8.67L2.5 8.08L3.44 6.33L6.25 4zM6.78 10.07L5.33 14.5L4.69 14.5L4.06 13.92L5.82 8.99z" />
    </svg>
  );
}

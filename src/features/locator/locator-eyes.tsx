import './locator.css';

/**
 * The commuter's dot's eyes (Figma 3878:6071, 3878:6072), in a 24 px box: they look about and
 * blink on their own (locator.css). On the dot, where they look moves the outer group (data-look)
 * and every face places them within it. Alone, as the middle in sight's ghost wears them, they
 * look about as the dot's glance does; under reduced motion they keep still.
 */
export function LocatorEyes() {
  return (
    <div aria-hidden className="locator-look absolute inset-0">
      <div className="locator-eyes absolute inset-0">
        <span className="locator-eye absolute top-[6.33px] left-[10.48px] h-1.5 w-1 rounded-full bg-surface" />
        <span className="locator-eye absolute top-[6.33px] left-[17.43px] h-1.5 w-1 rounded-full bg-surface" />
      </div>
    </div>
  );
}

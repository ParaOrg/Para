import { useLayoutEffect, useRef, useState } from 'react';

/** How wide an element is laid out, in pixels, kept current as it changes; 0 until it is measured. */
export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [widthPx, setWidthPx] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setWidthPx(el.offsetWidth);
    measure();
    const resized = new ResizeObserver(measure);
    resized.observe(el);
    return () => resized.disconnect();
  }, []);
  return { ref, widthPx };
}

interface SignboardPictureProps {
  src: string;
}

/** A signboard's picture on a small white card, 80 by 40, beside its name, which says it. */
export function SignboardPicture({ src }: SignboardPictureProps) {
  return (
    <img
      src={src}
      alt=""
      draggable={false}
      decoding="async"
      className="h-10 w-20 shrink-0 rounded-md border border-para-border-default bg-para-surface-default object-contain"
    />
  );
}

interface SignboardPictureProps {
  src: string;
}

/** A signboard's picture as the lists draw it, 78 by 32 at most, beside its name, which says it. */
export function SignboardPicture({ src }: SignboardPictureProps) {
  return (
    <img
      src={src}
      alt=""
      draggable={false}
      decoding="async"
      className="h-8 w-19.5 shrink-0 object-contain"
    />
  );
}

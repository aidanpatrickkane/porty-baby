import { getImageProps, type StaticImageData } from "next/image";

// Every page turn unmounts one page and mounts another, so each image in the
// book gets a brand-new <img> node on each turn. With next/image's default
// async decoding the browser paints that node before the bitmap is ready —
// one blank frame, which desktop decodes through fast enough to hide but a
// phone shows as a flash. Two things fix it: go through the optimizer so the
// bytes are a 44px thumbnail rather than the full-size original, and decode
// synchronously so the image lands in the same paint as the rest of the page.
// getImageProps also skips next/image's internal state, so a remount is a
// plain <img> insertion with nothing to settle afterwards.
export function bookImageProps(
  src: StaticImageData,
  alt: string,
  size: number,
) {
  const { props } = getImageProps({ src, alt, width: size, height: size });
  return { ...props, loading: "eager" as const, decoding: "sync" as const };
}

export default function BookImage({
  src,
  alt,
  size,
  className,
}: {
  src: StaticImageData;
  alt: string;
  size: number;
  className?: string;
}) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img {...bookImageProps(src, alt, size)} className={className} />;
}

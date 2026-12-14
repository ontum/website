import * as React from "react";

export type MediaRatio = "16x9" | "4x5" | "4x3" | "9x16";

export interface MediaFrameProps extends Omit<React.HTMLAttributes<HTMLElement>, "title"> {
  /** Aspect ratio of the box, reserved before the media loads (no layout shift). */
  ratio?: MediaRatio;
  /** Ratio under 900px, for media that is cropped differently on phones. */
  ratioNarrow?: MediaRatio;
  /** Visible caption under the box; renders must say so ("... (render)"). */
  caption?: React.ReactNode;
  /** id for the caption, so a video can point `aria-describedby` at it. */
  captionId?: string;
}

/** Aspect-ratio box for a poster, video or canvas. Children (picture, img, video, canvas) fill the box and stack in source order. */
export function MediaFrame({ ratio = "16x9", ratioNarrow, caption, captionId, className, children, ...rest }: MediaFrameProps) {
  const cls = ["ot-media", `ot-media--${ratio}`, ratioNarrow && `ot-media--n-${ratioNarrow}`, className].filter(Boolean).join(" ");
  return (
    <figure {...rest} className={cls}>
      <div className="ot-media__box">{children}</div>
      {caption != null && <figcaption id={captionId}>{caption}</figcaption>}
    </figure>
  );
}

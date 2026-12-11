import { forwardRef } from "react";
import {
  MascotPaperCrumple,
  type MascotPaperCrumpleHandle,
  type MascotPaperCrumpleProps,
} from "./MascotPaperCrumple";
import { MASCOT_BY_SLUG } from "../mascots";

export type IndividualMascotProps = Omit<
  MascotPaperCrumpleProps,
  "src" | "alt" | "aspectRatio"
> & {
  src?: string;
  alt?: string;
  aspectRatio?: number;
};

/**
 * Factory creating a dedicated, drop-in component for a specific mascot cutout
 * while keeping the asset path and animation parameters overridable.
 */
export function createMascotComponent(slug: string, displayName: string) {
  const Component = forwardRef<MascotPaperCrumpleHandle, IndividualMascotProps>(
    function MascotComponent(
      { src, alt, aspectRatio, seed, ...rest },
      ref
    ) {
      const def = MASCOT_BY_SLUG[slug];
      if (!def) {
        throw new Error(`Unknown mascot slug: ${slug}`);
      }
      return (
        <MascotPaperCrumple
          ref={ref}
          src={src ?? def.assetSrc}
          alt={alt ?? def.alt}
          aspectRatio={aspectRatio ?? def.aspectRatio}
          seed={seed ?? def.seed}
          {...rest}
        />
      );
    }
  );
  Component.displayName = displayName;
  return Component;
}

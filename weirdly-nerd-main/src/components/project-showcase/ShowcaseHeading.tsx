import { forwardRef } from "react";

interface ShowcaseHeadingProps {
  heading: string;
  description: string;
}

/** Split heading neatly into a two-line composition matching the reference aesthetic. */
function splitTwoLines(text: string): [string, string | null] {
  const words = text.trim().split(/\s+/);
  if (words.length <= 1) return [text, null];
  const splitIdx = Math.ceil(words.length / 2);
  return [
    words.slice(0, splitIdx).join(" "),
    words.slice(splitIdx).join(" "),
  ];
}

export const ShowcaseHeading = forwardRef<HTMLDivElement, ShowcaseHeadingProps>(
  function ShowcaseHeading({ heading, description }, ref) {
    const [lineOne, lineTwo] = splitTwoLines(heading);

    return (
      <div ref={ref} className="ps-heading-wrap">
        <h2 className="ps-heading">
          <span className="ps-heading-line">{lineOne}</span>
          {lineTwo && <span className="ps-heading-line">{lineTwo}</span>}
        </h2>
        {description && <p className="ps-subheading">{description}</p>}
      </div>
    );
  }
);

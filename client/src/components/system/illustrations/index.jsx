// Spot illustrations (spec §5.4, FE-5): flat shapes from the palette, coloured by tokens so dark mode follows.
// Decorative: the text next to them says what they mean.
const box = "h-auto w-40 max-w-full sm:w-48";

function Frame({ children, className = box }) {
  return (
    <svg viewBox="0 0 200 160" aria-hidden="true" focusable="false" className={className}>
      <ellipse cx="100" cy="146" rx="70" ry="8" className="fill-muted" />
      {children}
    </svg>
  );
}

/** My issues, empty: a PIN box with a sparkle. */
export function EmptyIssues(props) {
  return (
    <Frame {...props}>
      <rect x="52" y="30" width="96" height="96" rx="26" className="fill-primary" />
      <rect
        x="74"
        y="52"
        width="52"
        height="52"
        rx="12"
        fill="none"
        strokeWidth="7"
        className="stroke-primary-foreground"
      />
      <circle cx="113" cy="91" r="10" className="fill-report" />
      <path d="M160 26l4 10 10 4-10 4-4 10-4-10-10-4 10-4z" className="fill-report" />
    </Frame>
  );
}

/** Community or blog, empty: speech bubbles in category hues. */
export function EmptyFeed(props) {
  return (
    <Frame {...props}>
      <rect x="30" y="34" width="96" height="58" rx="22" className="fill-cat-water" />
      <path d="M52 90l-6 22 24-20z" className="fill-cat-water" />
      <rect x="82" y="66" width="92" height="56" rx="22" className="fill-cat-pothole" />
      <path d="M152 120l8 20-26-18z" className="fill-cat-pothole" />
      <circle cx="108" cy="94" r="6" className="fill-card" />
      <circle cx="128" cy="94" r="6" className="fill-card" />
      <circle cx="148" cy="94" r="6" className="fill-card" />
    </Frame>
  );
}

/** Offline or a failed load: a pin under a dotted cloud. */
export function Offline(props) {
  return (
    <Frame {...props}>
      <path
        d="M60 70a22 22 0 0 1 40-14 18 18 0 0 1 34 10 16 16 0 0 1-4 32H66a18 18 0 0 1-6-28z"
        fill="none"
        strokeWidth="5"
        strokeDasharray="4 8"
        strokeLinecap="round"
        className="stroke-muted-foreground"
      />
      <path
        d="M100 140s24-20 24-38a24 24 0 0 0-48 0c0 18 24 38 24 38z"
        className="fill-cat-other"
      />
      <circle cx="100" cy="102" r="9" className="fill-card" />
    </Frame>
  );
}

/** 404: a pin looking at a blank map tile. */
export function NotFoundArt(props) {
  return (
    <Frame {...props}>
      <rect x="86" y="40" width="88" height="88" rx="16" className="fill-muted" />
      <path
        d="M96 70h68M96 92h44M118 52v68"
        strokeWidth="4"
        strokeLinecap="round"
        className="stroke-border"
      />
      <path d="M58 132s22-18 22-34a22 22 0 0 0-44 0c0 16 22 34 22 34z" className="fill-primary" />
      <circle cx="58" cy="98" r="8" className="fill-primary-foreground" />
    </Frame>
  );
}

/** Report sent, fix confirmed: the round postmark with rays. */
export function SuccessStamp(props) {
  return (
    <Frame {...props}>
      <path
        d="M100 8v14M100 118v14M38 70h14M148 70h14M56 26l10 10M134 104l10 10M144 26l-10 10M66 104l-10 10"
        strokeWidth="5"
        strokeLinecap="round"
        className="stroke-report"
      />
      <circle cx="100" cy="70" r="42" className="fill-celebrate" />
      <circle
        cx="100"
        cy="70"
        r="33"
        fill="none"
        strokeWidth="3"
        strokeDasharray="5 6"
        className="stroke-on-celebrate"
      />
      <path
        d="M84 70l11 11 22-24"
        fill="none"
        strokeWidth="8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-on-celebrate"
      />
    </Frame>
  );
}

/** Pincode not served yet: a map with a "coming soon" flag. */
export function Waitlist(props) {
  return (
    <Frame {...props}>
      <path d="M30 50l46-16 48 16 46-16v86l-46 16-48-16-46 16z" className="fill-accent" />
      <path d="M76 34v86M124 50v86" strokeWidth="3" className="stroke-border" />
      <path d="M100 56v62" strokeWidth="5" strokeLinecap="round" className="stroke-foreground" />
      <path d="M102 58h40l-10 12 10 12h-40z" className="fill-report" />
    </Frame>
  );
}

import type { SVGProps } from "react";

const BLUE = "#5C8FDD";

type IconProps = SVGProps<SVGSVGElement> & { className?: string };

function Base({ className, children, ...rest }: IconProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      fill={BLUE}
      role="img"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

/** Teddy bear — flat blue silhouette with white face details */
export function TeddyIcon({ className }: IconProps) {
  return (
    <Base className={className}>
      <circle cx="17" cy="13.5" r="7" />
      <circle cx="47" cy="13.5" r="7" />
      <circle cx="32" cy="24" r="14" />
      <circle cx="32" cy="46" r="14.5" />
      <circle cx="14.5" cy="42" r="6.5" />
      <circle cx="49.5" cy="42" r="6.5" />
      <circle cx="21" cy="56.5" r="6" />
      <circle cx="43" cy="56.5" r="6" />
      <circle cx="26.5" cy="21" r="1.9" fill="#FFFFFF" />
      <circle cx="37.5" cy="21" r="1.9" fill="#FFFFFF" />
      <ellipse cx="32" cy="27.5" rx="5.6" ry="4.2" fill="#FFFFFF" />
      <circle cx="32" cy="26" r="1.7" fill={BLUE} />
    </Base>
  );
}

/** Baby onesie — torso, short sleeves and two leg snaps */
export function OnesieIcon({ className }: IconProps) {
  return (
    <Base className={className}>
      <rect
        x="5.5"
        y="13"
        width="12"
        height="17"
        rx="6"
        transform="rotate(14 11.5 21.5)"
      />
      <rect
        x="46.5"
        y="13"
        width="12"
        height="17"
        rx="6"
        transform="rotate(-14 52.5 21.5)"
      />
      <rect x="17" y="8" width="30" height="40" rx="10" />
      <rect x="18" y="42" width="12.5" height="17" rx="6" />
      <rect x="33.5" y="42" width="12.5" height="17" rx="6" />
      <circle cx="32" cy="9.5" r="3.2" fill="#FFFFFF" />
    </Base>
  );
}

/** Feeding bottle with milk level lines */
export function BottleIcon({ className }: IconProps) {
  return (
    <Base className={className}>
      <path d="M32 3 c3.9 0 6.2 2.7 6.2 5.6 H25.8 c0 -2.9 2.3 -5.6 6.2 -5.6 z" />
      <rect x="26" y="8.4" width="12" height="4.2" rx="2.1" />
      <rect x="25" y="12.4" width="14" height="7.2" rx="2.6" />
      <rect x="19" y="19.4" width="26" height="40.5" rx="7" />
      <rect x="24" y="31" width="16" height="2.6" rx="1.3" fill="#FFFFFF" />
      <rect x="24" y="37" width="16" height="2.6" rx="1.3" fill="#FFFFFF" />
      <rect x="24" y="43" width="9" height="2.6" rx="1.3" fill="#FFFFFF" />
    </Base>
  );
}

/** Classic pram: dome canopy, bassinet, curved handle and two wheels */
export function StrollerIcon({ className }: IconProps) {
  return (
    <Base className={className}>
      <path
        d="M38 32 C 46 30, 52.5 23.5, 52.5 15.5"
        fill="none"
        stroke={BLUE}
        strokeWidth="3.4"
        strokeLinecap="round"
      />
      <circle cx="52.5" cy="13.5" r="3.2" />
      <path d="M12 31.5 c0 -11.2 9 -19.7 19.6 -19.7 c9.1 0 16.7 5.9 19.1 14.1 l.9 5.6 z" />
      <rect x="10" y="31.5" width="30" height="11.5" rx="4.8" />
      <path
        d="M14.5 43 L20 50.5 M35.5 43 L38 50.5"
        fill="none"
        stroke={BLUE}
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <circle cx="20" cy="53" r="5.8" />
      <circle cx="38" cy="53" r="5.8" />
      <circle cx="20" cy="53" r="2.1" fill="#FFFFFF" />
      <circle cx="38" cy="53" r="2.1" fill="#FFFFFF" />
    </Base>
  );
}

/** Bib with neck opening (evenodd cut-out) */
export function BibIcon({ className }: IconProps) {
  return (
    <Base className={className}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M15 18 c0 -2.8 2.2 -5 5 -5 h24 c2.8 0 5 2.2 5 5 v9.5 c0 15.3 -8.1 26.5 -17 26.5 s-17 -11.2 -17 -26.5 z M25 17.5 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 z"
      />
    </Base>
  );
}

/** Rattle: ball head, stick, bottom ring */
export function RattleIcon({ className }: IconProps) {
  return (
    <Base className={className}>
      <circle cx="32" cy="17.5" r="13" />
      <circle cx="27" cy="12.5" r="2.4" fill="#FFFFFF" opacity="0.85" />
      <rect x="29" y="28" width="6" height="21" rx="3" />
      <circle
        cx="32"
        cy="52"
        r="6.4"
        fill="none"
        stroke={BLUE}
        strokeWidth="3.6"
      />
    </Base>
  );
}

/** Play ball with diagonal white stripe */
export function BallIcon({ className }: IconProps) {
  return (
    <Base className={className}>
      <circle cx="32" cy="32" r="21" />
      <path
        d="M10.5 38.5 C 20 26.5, 44 24.5, 55 30.5"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="3.6"
        strokeLinecap="round"
      />
    </Base>
  );
}

/** Stacking toy: top ball + three stacked rings */
export function StackerIcon({ className }: IconProps) {
  return (
    <Base className={className}>
      <circle cx="32" cy="11.5" r="6.8" />
      <ellipse
        cx="32"
        cy="25.5"
        rx="11"
        ry="6.2"
        stroke="#FBE7EB"
        strokeWidth="1.6"
      />
      <ellipse
        cx="32"
        cy="38"
        rx="14.8"
        ry="6.8"
        stroke="#FBE7EB"
        strokeWidth="1.6"
      />
      <ellipse
        cx="32"
        cy="50.5"
        rx="18.5"
        ry="7.2"
        stroke="#FBE7EB"
        strokeWidth="1.6"
      />
    </Base>
  );
}

/** Moochie coin — the real golden coin, round & transparent */
export function MoochieCoin({ className }: IconProps) {
  return (
     
    <img
      src="/moochie-coin.png"
      alt="Moochie coin"
      aria-hidden="true"
      draggable={false}
      className={`${className ?? ""} select-none object-contain drop-shadow-[0_2px_6px_rgba(34,63,123,0.18)]`}
    />
  );
}

/** User silhouette rising from the bottom edge (dashboard avatar) */
export function AvatarSilhouette({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      preserveAspectRatio="xMidYMax meet"
      role="img"
      aria-label="Profile picture placeholder"
    >
      <circle cx="50" cy="33" r="21" fill="#5C8FDD" />
      <path
        d="M50 61 c-25 0 -39 18 -39 39 h78 c0 -21 -14 -39 -39 -39 z"
        fill="#5C8FDD"
      />
    </svg>
  );
}

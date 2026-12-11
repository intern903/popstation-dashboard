/**
 * Pop Station logo lockups.
 *  - <SoulWordmark/>  the "p○p station" wordmark (Dot is the o), optional
 *    marigold tagline pill. `light` for deep-plum grounds.
 *  - <DotDashMark/>   the Dot-and-Dash mark (berry circle + marigold pill),
 *    the app icon / social avatar.
 */

export function SoulWordmark({
  className = "",
  light = false,
  tagline = false,
  style,
}: {
  className?: string;
  light?: boolean;
  tagline?: boolean;
  style?: React.CSSProperties;
}) {
  const ink = light ? "#FAF0E0" : "#5C1840";
  const dot = light ? "#C2578F" : "#8A1F5A";
  return (
    <span
      role="img"
      aria-label="pop station"
      className={`inline-flex flex-col items-start gap-[0.11em] ${className}`}
      style={{ fontFamily: "var(--font-outfit), sans-serif", color: ink, ...style }}
    >
      <span
        className="inline-flex items-center font-bold leading-[0.9] tracking-[-0.025em] whitespace-nowrap"
        style={{ fontSize: "1em" }}
      >
        p
        <svg
          viewBox="0 0 20 20"
          aria-hidden="true"
          style={{ width: "0.56em", height: "0.56em", margin: "0 0.035em", verticalAlign: "-0.03em" }}
        >
          <circle cx="10" cy="10" r="10" fill={dot} />
          <ellipse cx="7.3" cy="8.6" rx="2.6" ry="3" fill="#fff" />
          <ellipse cx="13.1" cy="8.6" rx="2.6" ry="3" fill="#fff" />
          <circle cx="8.3" cy="8.9" r="1.35" fill="#1A0F16" />
          <circle cx="14.1" cy="8.9" r="1.35" fill="#1A0F16" />
        </svg>
        p&nbsp;station
      </span>
      {tagline && (
        <span
          className="rounded-full font-medium leading-[1.15] text-ink"
          style={{
            background: "#F6B21C",
            padding: "0.05em 0.24em",
            fontSize: "0.36em",
          }}
        >
          AI for good, AI for all
        </span>
      )}
    </span>
  );
}

export function DotDashMark({
  className = "",
  title,
}: {
  className?: string;
  title?: string;
}) {
  return (
    <svg
      viewBox="0 0 104 40"
      className={className}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : "true"}
    >
      {title ? <title>{title}</title> : null}
      <circle cx="18" cy="20" r="14" fill="#8A1F5A" />
      <rect x="38" y="8" width="62" height="24" rx="12" fill="#F6B21C" />
      <ellipse cx="14.2" cy="18" rx="3.6" ry="4.2" fill="#fff" />
      <ellipse cx="22.3" cy="18" rx="3.6" ry="4.2" fill="#fff" />
      <circle cx="15.6" cy="18.5" r="1.9" fill="#1A0F16" />
      <circle cx="23.7" cy="18.5" r="1.9" fill="#1A0F16" />
      <ellipse cx="80" cy="19" rx="3.6" ry="4.2" fill="#fff" />
      <ellipse cx="89.5" cy="19" rx="3.6" ry="4.2" fill="#fff" />
      <circle cx="81.4" cy="19.5" r="1.9" fill="#1A0F16" />
      <circle cx="90.9" cy="19.5" r="1.9" fill="#1A0F16" />
    </svg>
  );
}

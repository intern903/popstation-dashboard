/**
 * Dot — the Pop Station house mark used in square slots (the "o" of the name,
 * bullets, app tiles). A berry circle with white eyes looking right. On deep
 * plum grounds Dot lightens to light berry (pass `light`).
 */
export default function StarMark({
  className = "",
  light = false,
  title,
}: {
  className?: string;
  light?: boolean;
  title?: string;
}) {
  const fill = light ? "#C2578F" : "#8A1F5A";
  return (
    <svg
      viewBox="0 0 20 20"
      className={className}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : "true"}
    >
      {title ? <title>{title}</title> : null}
      <circle cx="10" cy="10" r="10" fill={fill} />
      <ellipse cx="7.3" cy="8.6" rx="2.6" ry="3" fill="#fff" />
      <ellipse cx="13.1" cy="8.6" rx="2.6" ry="3" fill="#fff" />
      <circle cx="8.3" cy="8.9" r="1.35" fill="#1A0F16" />
      <circle cx="14.1" cy="8.9" r="1.35" fill="#1A0F16" />
    </svg>
  );
}

import * as React from "react";

/**
 * Stellarship Logistics — faceted 5-point star mark.
 * Geometry derived from the source logo (outer R=46, inner r=18, centered at 50,50).
 * Uses two shades of the brand amber to create the faceted 3D depth.
 */

type Variant = "mark" | "horizontal" | "stacked";

interface LogoProps extends React.SVGProps<SVGSVGElement> {
  variant?: Variant;
  /** Force monochrome (single-color) rendering — useful for favicons / print. */
  mono?: boolean;
  /** Override the primary brand color. Defaults to currentColor when mono, #F5A623 otherwise. */
  color?: string;
  /** Show the tagline under the wordmark (stacked variant only). */
  tagline?: boolean;
  /** Wordmark color (defaults to currentColor so it inherits theme). */
  textColor?: string;
  className?: string;
}

// Pre-computed star vertices
const O = [
  [50.0, 4.0],
  [93.75, 35.79],
  [77.04, 87.21],
  [22.96, 87.21],
  [6.25, 35.79],
] as const;
const I = [
  [60.58, 35.44],
  [67.12, 55.56],
  [50.0, 68.0],
  [32.88, 55.56],
  [39.42, 35.44],
] as const;
const C = [50, 50] as const;

const p = (pt: readonly [number, number]) => `${pt[0]},${pt[1]}`;
const tri = (a: readonly [number, number], b: readonly [number, number], c: readonly [number, number]) =>
  `M${p(a)} L${p(b)} L${p(c)} Z`;

export function StellarshipMark({
  size = 48,
  color,
  mono = false,
  className,
  ...rest
}: { size?: number; color?: string; mono?: boolean; className?: string } & React.SVGProps<SVGSVGElement>) {
  const base = color ?? (mono ? "currentColor" : "#F5A623");
  const shade = mono ? base : "#C77E12"; // darker facet
  const light = mono ? base : base; // lighter facet = base

  // Build 15 facets: each arm splits into 2, each center pentagon wedge is 1 (×5).
  const armFacets: { d: string; fill: string }[] = [];
  for (let i = 0; i < 5; i++) {
    const left = I[(i + 4) % 5];
    const right = I[i];
    const outer = O[i];
    // Left half darker, right half lighter (consistent light source upper-right)
    armFacets.push({ d: tri(left, outer, C), fill: shade });
    armFacets.push({ d: tri(C, outer, right), fill: light });
  }
  const centerFacets: { d: string; fill: string }[] = [];
  for (let i = 0; i < 5; i++) {
    const a = I[i];
    const b = I[(i + 1) % 5];
    centerFacets.push({ d: tri(C, a, b), fill: i % 2 === 0 ? light : shade });
  }

  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
      {...rest}
    >
      {armFacets.map((f, i) => (
        <path key={`a${i}`} d={f.d} fill={f.fill} />
      ))}
      {centerFacets.map((f, i) => (
        <path key={`c${i}`} d={f.d} fill={f.fill} />
      ))}
    </svg>
  );
}

export function StellarshipLogo({
  variant = "horizontal",
  mono = false,
  color,
  textColor,
  tagline = false,
  className,
  ...rest
}: LogoProps) {
  const brand = color ?? (mono ? "currentColor" : "#F5A623");
  const ink = textColor ?? "currentColor";

  if (variant === "mark") {
    return <StellarshipMark color={brand} mono={mono} className={className} {...rest} />;
  }

  if (variant === "stacked") {
    return (
      <div className={`inline-flex flex-col items-center gap-2 ${className ?? ""}`}>
        <StellarshipMark color={brand} mono={mono} size={56} />
        <div className="text-center leading-none">
          <div
            className="font-semibold tracking-[0.22em] text-[15px]"
            style={{ color: ink, fontFamily: "'Exo 2', 'Inter', system-ui, sans-serif" }}
          >
            STELLARSHIP
          </div>
          <div
            className="mt-1 text-[10px] tracking-[0.42em]"
            style={{ color: brand, fontFamily: "'Exo 2', 'Inter', system-ui, sans-serif" }}
          >
            LOGISTICS
          </div>
          {tagline && (
            <div
              className="mt-2 text-[8px] tracking-[0.32em] opacity-60"
              style={{ color: ink, fontFamily: "'Exo 2', 'Inter', system-ui, sans-serif" }}
            >
              DELIVERING BEYOND BOUNDARIES
            </div>
          )}
        </div>
      </div>
    );
  }

  // horizontal
  return (
    <div className={`inline-flex items-center gap-3 ${className ?? ""}`}>
      <StellarshipMark color={brand} mono={mono} size={36} />
      <div className="leading-none">
        <div
          className="font-semibold tracking-[0.18em] text-[13px]"
          style={{ color: ink, fontFamily: "'Exo 2', 'Inter', system-ui, sans-serif" }}
        >
          STELLARSHIP
        </div>
        <div
          className="mt-1 text-[9px] tracking-[0.36em]"
          style={{ color: brand, fontFamily: "'Exo 2', 'Inter', system-ui, sans-serif" }}
        >
          LOGISTICS
        </div>
      </div>
    </div>
  );
}

export default StellarshipLogo;

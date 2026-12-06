import {
  DISCOVERY_NODES,
  ENTITY_LINKS,
  ENTITY_NODES,
  LANDMARK_BLOCKS,
  PLATE,
} from "@/components/three/sensory/stackLayout";
import { cn } from "@/lib/utils/cn";
import { accentInk, SENSORY_STORY_LAYERS } from "./layers";

/*
 * Vector twin of the WebGL audit stack (Movement I): the same plate
 * footprint, the same layer glyph layouts (from stackLayout) and the same
 * 3/4 camera, projected into an SVG. Every outline is a true projection of
 * the skewed plane, so focus highlights follow the plates instead of
 * floating as screen rectangles. Movement II's stills are in
 * StoryFallbackArt.tsx.
 *
 * Pure math, no client JS: renders identically on server and client.
 */

const AZIMUTH = 0.62;
const ELEVATION = 0.5;
const UNIT = 100;
const COS_A = Math.cos(AZIMUTH);
const SIN_A = Math.sin(AZIMUTH);
const COS_E = Math.cos(ELEVATION);
const SIN_E = Math.sin(ELEVATION);
const BEAM_OVERSHOOT = 0.75;

type Point = readonly [number, number];
type Local = readonly [x: number, z: number];

function project(x: number, y: number, z: number): Point {
  const right = x * COS_A - z * SIN_A;
  const toward = x * SIN_A + z * COS_A;
  return [right * UNIT, (-y * COS_E + toward * SIN_E) * UNIT];
}

function toPoints(points: readonly Point[]): string {
  return points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
}

/** Rounded plate outline in plate-local (x, z). */
function plateOutline(): Local[] {
  const { halfX, halfZ, radius } = PLATE;
  const corners = [
    { cx: halfX - radius, cz: halfZ - radius, start: 0 },
    { cx: -(halfX - radius), cz: halfZ - radius, start: Math.PI / 2 },
    { cx: -(halfX - radius), cz: -(halfZ - radius), start: Math.PI },
    { cx: halfX - radius, cz: -(halfZ - radius), start: Math.PI * 1.5 },
  ];
  const ring: Local[] = [];
  for (const corner of corners) {
    for (let s = 0; s <= 4; s++) {
      const angle = corner.start + (s / 4) * (Math.PI / 2);
      ring.push([corner.cx + Math.cos(angle) * radius, corner.cz + Math.sin(angle) * radius]);
    }
  }
  return ring;
}

const OUTLINE = plateOutline();

interface Glyph {
  points: Local[];
  closed: boolean;
  tone?: "accent" | "danger";
}

function rect(x0: number, z0: number, x1: number, z1: number): Glyph {
  return { points: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], closed: true };
}

function circle(cx: number, cz: number, r: number, tone?: Glyph["tone"]): Glyph {
  const points: Local[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    points.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
  }
  return { points, closed: true, tone };
}

function line(a: Local, b: Local, tone?: Glyph["tone"]): Glyph {
  return { points: [a, b], closed: false, tone };
}

/** One glyph set per layer, mirroring the etched plate patterns in 3D. */
const LAYER_GLYPHS: readonly Glyph[][] = [
  [
    line([-1.25, -0.72], [1.25, -0.72]),
    rect(-1.2, -0.55, 0.55, 0.14),
    rect(0.72, -0.55, 1.22, 0.14),
    line([-1.2, 0.38], [0.95, 0.38]),
    line([-1.2, 0.54], [0.5, 0.54]),
    line([-1.2, 0.7], [0.05, 0.7]),
  ],
  [
    ...[-0.7, -0.43, -0.16, 0.11, 0.38, 0.65].map((z) => line([-1.25, z], [-0.72, z])),
    line(DISCOVERY_NODES.root, DISCOVERY_NODES.robots),
    line(DISCOVERY_NODES.root, DISCOVERY_NODES.llms, "danger"),
    line(DISCOVERY_NODES.root, DISCOVERY_NODES.sitemap),
    line(DISCOVERY_NODES.sitemap, DISCOVERY_NODES.page),
    circle(...DISCOVERY_NODES.root, 0.07),
    circle(...DISCOVERY_NODES.robots, 0.06),
    circle(...DISCOVERY_NODES.llms, 0.07, "danger"),
    circle(...DISCOVERY_NODES.sitemap, 0.06),
    circle(...DISCOVERY_NODES.page, 0.05),
  ],
  LANDMARK_BLOCKS.map((block) =>
    rect(
      block.x - block.width / 2,
      block.z - block.depth / 2,
      block.x + block.width / 2,
      block.z + block.depth / 2,
    ),
  ),
  // 04 Extract: the entity graph, four nodes and the edges between them.
  [
    ...ENTITY_LINKS.map(([from, to]) => line([from.x, from.z], [to.x, to.z])),
    ...ENTITY_NODES.map((node) => circle(node.x, node.z, node.size * 0.8)),
  ],
  // 05 Diagnose: three pillars around the beam, and the score rail with today's mark.
  [
    circle(0, 0, 0.16),
    rect(-0.84, -0.5, -0.5, -0.16),
    rect(-0.17, 0.26, 0.17, 0.6),
    rect(0.5, -0.5, 0.84, -0.16),
    line([-1.0, 0.78], [1.0, 0.78]),
    line([-0.32, 0.7], [-0.32, 0.86], "danger"),
  ],
];

interface IsometricStackArtProps {
  /** Highlighted plate (0..4); null, or an act beyond the stack, renders every plate neutral. */
  activeIndex?: number | null;
  /** Vertical gap between plates in world units (0.07 = compact slab). */
  gap?: number;
  /** Show 01..05 indices beside the plates. */
  showIndices?: boolean;
  title?: string;
  className?: string;
}

export function IsometricStackArt({
  activeIndex = null,
  gap = 0.62,
  showIndices = false,
  title,
  className,
}: IsometricStackArtProps) {
  const plateY = (index: number) => (2 - index) * gap;
  const lift = 10;
  const liftStyle = (active: boolean) => ({
    transform: `translateY(${active ? -lift : 0}px)`,
    transition: "transform 420ms cubic-bezier(0.22, 1, 0.36, 1)",
  });
  // An index outside the stack highlights nothing instead of reading past the plates.
  const focused = activeIndex !== null && activeIndex >= 0 && activeIndex < SENSORY_STORY_LAYERS.length ? activeIndex : null;
  const activeLayer = focused === null ? null : (SENSORY_STORY_LAYERS[focused] ?? null);
  const glyphPoints = (index: number, glyph: Glyph) =>
    toPoints(glyph.points.map(([gx, gz]) => project(gx, plateY(index), gz)));

  // Bounds: every plate outline (top and skirt), the beam top and the lift.
  const allPoints: Point[] = [];
  for (let i = 0; i < SENSORY_STORY_LAYERS.length; i++) {
    for (const [x, z] of OUTLINE) {
      allPoints.push(project(x, plateY(i), z), project(x, plateY(i) - PLATE.thickness * 2, z));
    }
  }
  const beamTop = project(0, plateY(0) + BEAM_OVERSHOOT, 0);
  allPoints.push(beamTop);
  const xs = allPoints.map(([x]) => x);
  const ys = allPoints.map(([, y]) => y);
  const pad = 16;
  const minX = Math.min(...xs) - pad;
  const minY = Math.min(...ys) - pad - lift;
  const width = Math.max(...xs) + pad + (showIndices ? 34 : 0) - minX;
  const height = Math.max(...ys) + pad - minY;

  const beamActive = focused === SENSORY_STORY_LAYERS.length - 1;

  return (
    <svg
      viewBox={`${minX.toFixed(1)} ${minY.toFixed(1)} ${width.toFixed(1)} ${height.toFixed(1)}`}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      className={cn("block", className)}
    >
      {[...SENSORY_STORY_LAYERS.keys()].reverse().map((index) => {
        const layer = SENSORY_STORY_LAYERS[index];
        if (!layer) return null;
        const y = plateY(index);
        const isActive = index === focused;
        const top = OUTLINE.map(([x, z]) => project(x, y, z));
        const skirt = OUTLINE.map(([x, z]) => project(x, y - PLATE.thickness * 2, z));
        const stroke = isActive ? layer.accent : "rgba(230, 233, 245, 0.18)";
        const glyphStroke = isActive ? accentInk(layer.accent, 0.25) : "rgba(230, 233, 245, 0.2)";
        const indexAnchor = project(PLATE.halfX + 0.1, y, PLATE.halfZ * 0.15);

        // Beam segment from the plate below up to this plate, drawn before
        // this plate so the glass reads as being pierced, not overlaid.
        const below = index + 1 < SENSORY_STORY_LAYERS.length ? plateY(index + 1) : null;
        const beamFrom = below === null ? null : project(0, below, 0);
        const beamTo = project(0, y, 0);

        return (
          <g key={layer.id}>
            {beamFrom && (
              <line
                x1={beamFrom[0]}
                y1={beamFrom[1]}
                x2={beamTo[0]}
                y2={beamTo[1]}
                stroke="#FF8A3D"
                strokeOpacity={beamActive ? 0.9 : 0.28}
                strokeWidth={beamActive ? 2 : 1}
                vectorEffect="non-scaling-stroke"
              />
            )}
            <g style={liftStyle(isActive)}>
              <polygon points={toPoints(skirt)} fill="#0B0B12" fillOpacity={0.85} stroke="rgba(230, 233, 245, 0.08)" vectorEffect="non-scaling-stroke" />
              <polygon points={toPoints(top)} fill="#101018" fillOpacity={0.8} stroke="none" />
              <polygon
                points={toPoints(top)}
                fill={layer.accent}
                fillOpacity={isActive ? 0.1 : 0}
                stroke={stroke}
                strokeWidth={isActive ? 1.5 : 1}
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
              {LAYER_GLYPHS[index]?.map((glyph, glyphIndex) => {
                const points = glyphPoints(index, glyph);
                const color = glyph.tone === "danger" ? "#F43F5E" : glyphStroke;
                return glyph.closed ? (
                  <polygon key={glyphIndex} points={points} fill="none" stroke={color} strokeWidth={1} vectorEffect="non-scaling-stroke" />
                ) : (
                  <polyline key={glyphIndex} points={points} fill="none" stroke={color} strokeWidth={1} strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                );
              })}
              {showIndices && (
                <text
                  x={indexAnchor[0] + 12}
                  y={indexAnchor[1] + 4}
                  fill={isActive ? accentInk(layer.accent) : "rgba(155, 163, 179, 0.7)"}
                  fontSize={13}
                  fontFamily="var(--font-jetbrains-mono), ui-monospace, monospace"
                >
                  {layer.index}
                </text>
              )}
            </g>
          </g>
        );
      })}
      <line
        x1={project(0, plateY(0), 0)[0]}
        y1={project(0, plateY(0), 0)[1]}
        x2={beamTop[0]}
        y2={beamTop[1]}
        stroke="#FF8A3D"
        strokeOpacity={beamActive ? 0.9 : 0.28}
        strokeWidth={beamActive ? 2 : 1}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
      {/*
        X-ray pass: the focused plate's outline and glyphs again, dashed, on
        top of everything — hidden edges read like a technical drawing.
      */}
      {activeLayer && focused !== null && (
        <g style={liftStyle(true)} opacity={0.6} pointerEvents="none">
          <polygon
            points={toPoints(OUTLINE.map(([x, z]) => project(x, plateY(focused), z)))}
            fill="none"
            stroke={activeLayer.accent}
            strokeDasharray="3 3"
            vectorEffect="non-scaling-stroke"
          />
          {LAYER_GLYPHS[focused]?.map((glyph, glyphIndex) =>
            glyph.closed ? (
              <polygon key={glyphIndex} points={glyphPoints(focused, glyph)} fill="none" stroke={accentInk(activeLayer.accent, 0.25)} strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />
            ) : (
              <polyline key={glyphIndex} points={glyphPoints(focused, glyph)} fill="none" stroke={accentInk(activeLayer.accent, 0.25)} strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />
            ),
          )}
        </g>
      )}
    </svg>
  );
}

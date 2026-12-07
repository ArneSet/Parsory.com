import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import { ROADMAP_PHASES, type RoadmapPhase } from "./phases";
import { INTRO_STOP } from "./timeline";

/*
 * Still twin of the WebGL expedition, for reduced motion and for browsers
 * without WebGL: one vector emblem per stop, standing where the exhibit
 * would and lit as far as the chapter has been read. Each bespoke emblem is
 * a flat elevation of its 3D exhibit; a milestone without one gets the
 * generic waypoint, drawn from its data alone. Decorative like the canvas it
 * replaces: the editorial overlay carries the words.
 *
 * Emblem space is the exhibit's own, in world units: x right, y up, origin
 * at the centre, 50 px to the unit on a 400 px square.
 */

const MIST = "#E6E9F5";
const MINT = "#34D399";
const DANGER = "#F43F5E";
const MONO = "var(--font-jetbrains-mono), ui-monospace, monospace";
const TAU = Math.PI * 2;
const UNIT = 50;

const sx = (x: number) => 200 + x * UNIT;
const sy = (y: number) => 200 - y * UNIT;
const rad = (degrees: number) => (degrees * Math.PI) / 180;
const polar = (degrees: number, radius: number): [number, number] => [
  Math.cos(rad(degrees)) * radius,
  Math.sin(rad(degrees)) * radius,
];
const hair = { strokeWidth: 1, vectorEffect: "non-scaling-stroke" } as const;
const open = { fill: "none", ...hair } as const;

interface EmblemProps {
  phase: RoadmapPhase;
  /** How many deliverables have come to light. */
  shown: number;
}

/**
 * Opacity of the part a beat builds: full once its deliverable is read. Until
 * then a shipped milestone stands at half light and a planned one is a draft.
 */
function levelsOf({ phase, shown }: EmblemProps) {
  const rest = phase.status === "live" ? 0.45 : 0.16;
  return (beat: number) => (shown > beat ? 1 : rest);
}

function Tag({ x, y, children, anchor = "middle", fill = MIST, size = 9, opacity = 1 }: {
  x: number;
  y: number;
  children: ReactNode;
  anchor?: "start" | "middle" | "end";
  fill?: string;
  size?: number;
  opacity?: number;
}) {
  return (
    <text x={sx(x)} y={sy(y) + size * 0.34} textAnchor={anchor} fontFamily={MONO} fontSize={size} fill={fill} opacity={opacity}>
      {children}
    </text>
  );
}

function Ring({ r, at = [0, 0], stroke, opacity = 1, dash, width = 1 }: {
  r: number;
  at?: readonly [number, number];
  stroke: string;
  opacity?: number;
  dash?: string;
  width?: number;
}) {
  return (
    <circle cx={sx(at[0])} cy={sy(at[1])} r={r * UNIT} stroke={stroke} strokeOpacity={opacity} strokeDasharray={dash} fill="none" strokeWidth={width} vectorEffect="non-scaling-stroke" />
  );
}

function Node({ at, r = 0.1, color, opacity = 1, solid = true }: {
  at: readonly [number, number];
  r?: number;
  color: string;
  opacity?: number;
  solid?: boolean;
}) {
  return (
    <g opacity={opacity}>
      <circle cx={sx(at[0])} cy={sy(at[1])} r={r * UNIT} stroke={color} {...open} />
      {solid && <circle cx={sx(at[0])} cy={sy(at[1])} r={r * UNIT * 0.4} fill={color} />}
    </g>
  );
}

function Line({ from, to, stroke, opacity = 1, dash }: {
  from: readonly [number, number];
  to: readonly [number, number];
  stroke: string;
  opacity?: number;
  dash?: string;
}) {
  return <line x1={sx(from[0])} y1={sy(from[1])} x2={sx(to[0])} y2={sy(to[1])} stroke={stroke} strokeOpacity={opacity} strokeDasharray={dash} {...open} />;
}

function Plate({ at, w, h, stroke, opacity = 1, r = 3, fill = "none" }: {
  at: readonly [number, number];
  w: number;
  h: number;
  stroke: string;
  opacity?: number;
  r?: number;
  fill?: string;
}) {
  return (
    <rect x={sx(at[0] - w / 2)} y={sy(at[1] + h / 2)} width={w * UNIT} height={h * UNIT} rx={r} stroke={stroke} fill={fill} opacity={opacity} {...hair} />
  );
}

/** An arc of a circle around `at`, counter-clockwise from `from` to `to` (degrees). */
function Arc({ r, from, to, stroke, at = [0, 0], opacity = 1, width = 1 }: {
  r: number;
  from: number;
  to: number;
  stroke: string;
  at?: readonly [number, number];
  opacity?: number;
  width?: number;
}) {
  const [x0, y0] = polar(from, r);
  const [x1, y1] = polar(to, r);
  const large = to - from > 180 ? 1 : 0;
  return (
    <path
      d={`M${sx(at[0] + x0).toFixed(1)} ${sy(at[1] + y0).toFixed(1)}A${r * UNIT} ${r * UNIT} 0 ${large} 0 ${sx(at[0] + x1).toFixed(1)} ${sy(at[1] + y1).toFixed(1)}`}
      stroke={stroke}
      strokeOpacity={opacity}
      strokeWidth={width}
      fill="none"
      vectorEffect="non-scaling-stroke"
    />
  );
}

/* --------------------------------- Emblems -------------------------------- */

/** The generic emblem: a survey ring cut into one segment per deliverable. */
function WaypointEmblem(props: EmblemProps) {
  const { phase, shown } = props;
  const beats = Math.max(1, phase.deliverables.length);
  const step = 360 / beats;
  const gap = Math.min(6, step * 0.2);
  return (
    <>
      <Ring r={2.95} stroke={phase.accent} opacity={0.35} />
      <Ring r={2.55} stroke={phase.accent} opacity={0.3} dash="2 8" />
      {Array.from({ length: beats }, (_, beat) => {
        const from = 90 - (beat + 1) * step + gap / 2;
        const lit = beat < shown;
        return (
          <g key={beat}>
            <Arc r={1.9} from={from} to={from + step - gap} stroke={phase.accent} opacity={lit ? 1 : 0.3} width={lit ? 3 : 1.5} />
            <Node at={polar(from + (step - gap) / 2, 2.55)} color={phase.accent} opacity={lit ? 1 : 0.4} solid={lit} />
            <Tag x={polar(from + (step - gap) / 2, 3.2)[0]} y={polar(from + (step - gap) / 2, 3.2)[1]} opacity={lit ? 1 : 0.5}>
              {String(beat + 1).padStart(2, "0")}
            </Tag>
          </g>
        );
      })}
      <Ring r={0.78} stroke={phase.accent} opacity={0.6} />
      <circle cx={200} cy={200} r={8} fill={shown >= beats ? phase.accent : MIST} fillOpacity={shown >= beats ? 1 : 0.7} />
    </>
  );
}

/** v1.0: the lens assembly, read left to right. */
function CompilerEmblem(props: EmblemProps) {
  const { accent } = props.phase;
  const level = levelsOf(props);
  return (
    <>
      <Ring r={2.62} stroke={accent} opacity={0.7} />
      <Ring r={2.5} stroke={accent} opacity={0.35} dash="1 5" />
      <g opacity={level(0)}>
        <Line from={[-3.42, 0.66]} to={[-0.82, 0.14]} stroke={MIST} dash="5 5" opacity={0.7} />
        <Line from={[-3.42, -0.66]} to={[-0.82, -0.14]} stroke={accent} />
        <Tag x={-3.5} y={0.96} anchor="start" opacity={0.75}>raw HTTP</Tag>
        <Tag x={-3.5} y={-0.96} anchor="start" fill={accent}>headless Chromium</Tag>
      </g>
      {[[2.14, 0.87, 0, 0.92], [1.78, 0.84, 24, 0.84], [1.42, 0.9, -20, 0.77]].map(([r = 1, squash = 1, turn = 0, score = 1], index) => (
        <g key={index} transform={`rotate(${turn} 200 200)`}>
          <ellipse cx={200} cy={200} rx={r * UNIT} ry={r * UNIT * squash} stroke={accent} strokeOpacity={0.3} {...open} />
          <ellipse
            cx={200}
            cy={200}
            rx={r * UNIT}
            ry={r * UNIT * squash}
            stroke={accent}
            strokeWidth={2.5}
            fill="none"
            pathLength={1}
            strokeDasharray={`${score} 1`}
            opacity={level(1)}
          />
        </g>
      ))}
      <g opacity={level(2)}>
        {[142, 116, 90, 64, 38].map((angle) => (
          <Plate key={angle} at={polar(angle, 2.62)} w={0.2} h={0.2} stroke={accent} fill="#06060A" r={2} />
        ))}
        <Tag x={0} y={3.12}>MCP Card</Tag>
      </g>
      {Array.from({ length: 10 }, (_, file) => {
        const [x, y] = polar(212 + (file * 116) / 9, 2.98);
        return <Plate key={file} at={[x, y]} w={0.3} h={0.4} stroke={props.shown > 3 ? MINT : accent} opacity={level(3)} r={1.5} />;
      })}
      <g opacity={level(4)}>
        <Ring r={1.02} stroke={accent} dash="3 4" opacity={0.7} />
        <Tag x={0} y={-2.14} size={8.5}>{"/api/surface/<domain>/mcp"}</Tag>
      </g>
      <g opacity={level(5)}>
        {[0.95, 0, -0.95].map((y) => {
          const node: [number, number] = [3.22 - Math.abs(y) * 0.16, y];
          return (
            <g key={y}>
              <Line from={[0.84, y * 0.12]} to={node} stroke={accent} />
              <Node at={node} r={0.13} color={accent} />
            </g>
          );
        })}
      </g>
      <Ring r={0.84} stroke={accent} />
      <Ring r={0.68} stroke={accent} opacity={0.5} dash="3 5" />
      <circle cx={200} cy={200} r={9} fill={MIST} />
      <circle cx={200} cy={200} r={22} fill={accent} fillOpacity={0.22} />
    </>
  );
}

/** v1.1: the site map inside its perimeter. */
function CrawlEmblem(props: EmblemProps) {
  const { accent } = props.phase;
  const level = levelsOf(props);
  const alarm = props.shown > 1;
  return (
    <>
      <Ring r={0.46} stroke={accent} />
      <Tag x={0} y={-0.76} size={8} opacity={0.8}>yourdomain.com</Tag>
      <g opacity={level(0)}>
        {[90, 18, -54, -126, 162].map((angle, section) => (
          <g key={angle}>
            <Line from={polar(angle, 0.46)} to={polar(angle, 1.08)} stroke={accent} />
            {[-27, -9, 9, 27].map((offset, page) => {
              const regressed = alarm && section === 2 && page === 2;
              return (
                <g key={offset}>
                  <Line from={polar(angle, 1.08)} to={polar(angle + offset, 1.94)} stroke={accent} opacity={0.5} />
                  <Node at={polar(angle + offset, 1.94)} r={regressed ? 0.11 : 0.07} color={regressed ? DANGER : accent} />
                </g>
              );
            })}
            <Node at={polar(angle, 1.08)} r={0.12} color={accent} />
          </g>
        ))}
        <Tag x={0} y={2.92}>25 routes</Tag>
      </g>
      <Ring r={2.5} stroke={accent} opacity={Math.max(level(1), 0.3)} dash={props.shown > 1 ? undefined : "3 6"} width={props.shown > 1 ? 2 : 1} />
      {alarm && (
        <>
          <Arc r={2.5} from={-60} to={-30} stroke={DANGER} width={3} />
          <Line from={polar(-45, 1.94)} to={polar(-45, 2.5)} stroke={DANGER} />
          {[-62, -45, -28].map((angle) => (
            <Node key={angle} at={polar(angle, 3.06)} r={0.07} color={MIST} />
          ))}
        </>
      )}
      <g opacity={level(2)}>
        <Line from={[-3.78, 0]} to={[-3.06, 0]} stroke={accent} dash="4 4" />
        <Line from={[-3.02, -0.34]} to={[-3.02, 0.34]} stroke={DANGER} />
        <Tag x={-3.1} y={0.62} size={8.5}>parsory-check</Tag>
      </g>
      <g opacity={level(3)}>
        {[0.93, 0.56, 0.41].map((score, index) => {
          const x = 2.9 + index * 0.25;
          return (
            <g key={score}>
              <Plate at={[x, 0.02]} w={0.15} h={0.9} stroke={index === 0 ? accent : MIST} opacity={index === 0 ? 1 : 0.5} r={1} />
              <rect x={sx(x - 0.075)} y={sy(-0.43 + 0.9 * score)} width={0.15 * UNIT} height={0.9 * score * UNIT} fill={index === 0 ? accent : MIST} fillOpacity={index === 0 ? 0.5 : 0.25} />
            </g>
          );
        })}
        <Tag x={3.15} y={0.74} fill={accent}>+37</Tag>
      </g>
    </>
  );
}

/** v1.2: the gateway with your hostname on it. */
function GatewayEmblem(props: EmblemProps) {
  const { accent } = props.phase;
  const level = levelsOf(props);
  const built = props.shown > 0;
  const arch = (inset: number) =>
    `M${sx(-1.3 + inset)} ${sy(-2.5)}V${sy(0.6)}A${(1.3 - inset) * UNIT} ${(1.3 - inset) * UNIT} 0 0 1 ${sx(1.3 - inset)} ${sy(0.6)}V${sy(-2.5)}`;
  return (
    <>
      <path d={arch(0)} stroke={accent} strokeOpacity={built ? 1 : 0.35} strokeDasharray={built ? undefined : "4 6"} {...open} />
      <path d={arch(0.16)} stroke={accent} strokeOpacity={built ? 0.55 : 0.15} {...open} />
      <Line from={[-2, -2.5]} to={[2, -2.5]} stroke={accent} opacity={0.6} />
      <g opacity={level(0)}>
        <Tag x={0} y={2.34} size={11}>mcp.yourdomain.com</Tag>
        <Tag x={-2.3} y={2.72} size={8} opacity={0.7}>CNAME</Tag>
        <Ring r={0.52} at={[0, -0.3]} stroke={accent} />
        <circle cx={sx(0)} cy={sy(-0.3)} r={8} fill={MIST} />
      </g>
      <g opacity={level(1)}>
        {([[-2.7, 1.15], [-3.0, -0.4], [2.7, 1.15], [3.0, -0.4]] as const).map((agent) => (
          <g key={agent.join()}>
            <path d={`M${sx(0)} ${sy(-0.3)}Q${sx(agent[0] * 0.5)} ${sy(agent[1] + 0.9)} ${sx(agent[0])} ${sy(agent[1])}`} stroke={accent} {...open} />
            <Node at={agent} r={0.13} color={accent} />
          </g>
        ))}
      </g>
      <g opacity={level(2)}>
        {[-2.1, -0.7, 0.7, 2.1].map((x) => (
          <g key={x}>
            <Plate at={[x, -1.5]} w={0.86} h={0.56} stroke={accent} fill="#06060A" />
            <circle cx={sx(x + 0.3)} cy={sy(-1.32)} r={2.5} fill={props.shown > 2 ? MINT : accent} />
          </g>
        ))}
      </g>
    </>
  );
}

/** v2.0: one workspace, then three regional clusters. */
function ConstellationEmblem(props: EmblemProps) {
  const { accent } = props.phase;
  const level = levelsOf(props);
  const split = props.shown > 3;
  const orbits = [[1.12, 0.5, 20, 7], [1.86, 0.58, -17, 9], [2.58, 0.38, -7, 11]] as const;
  const clusters = [[-1.85, -1.05, 23], [1.85, -1.05, -23], [0, 1.58, 0]] as const;
  return (
    <>
      <g opacity={level(0)}>
        {!split &&
          orbits.map(([r, squash, turn, count]) => (
            <g key={r} transform={`rotate(${-turn} 200 200)`}>
              <ellipse cx={200} cy={200} rx={r * UNIT} ry={r * UNIT * squash} stroke={accent} strokeOpacity={0.4} {...open} />
              {Array.from({ length: count }, (_, slot) => {
                const angle = (slot / count) * TAU;
                return <Plate key={slot} at={[Math.cos(angle) * r, Math.sin(angle) * r * squash]} w={0.34} h={0.22} stroke={accent} fill="#06060A" r={1.5} />;
              })}
            </g>
          ))}
        {split &&
          clusters.map(([x, y, turn]) => (
            <g key={x} transform={`rotate(${-turn} ${sx(x)} ${sy(y)})`}>
              <ellipse cx={sx(x)} cy={sy(y)} rx={0.98 * UNIT} ry={0.98 * UNIT * 0.52} stroke={accent} strokeOpacity={0.45} {...open} />
              {Array.from({ length: 9 }, (_, slot) => {
                const angle = (slot / 9) * TAU;
                return <Plate key={slot} at={[x + Math.cos(angle) * 0.98, y + Math.sin(angle) * 0.51]} w={0.3} h={0.2} stroke={accent} fill="#06060A" r={1.5} />;
              })}
              <Node at={[x, y]} r={0.1} color={accent} />
            </g>
          ))}
        <Tag x={0} y={-0.7} fill={accent}>25+ domains</Tag>
      </g>
      <g opacity={level(1)}>
        <Ring r={3.05} stroke={accent} dash="6 5" />
        {[205, 237.5, 270, 302.5, 335].map((angle) => (
          <Node key={angle} at={polar(angle, 3.05)} r={0.1} color={accent} solid={false} />
        ))}
      </g>
      <g opacity={level(2)}>
        {[62, 90, 118].map((angle) => (
          <Plate key={angle} at={polar(angle, 3.14)} w={0.44} h={0.58} stroke={accent} fill="#06060A" r={2} />
        ))}
      </g>
      {split && <Tag x={0} y={-1.84} fill={accent}>EU multi-region</Tag>}
      <Ring r={0.44} stroke={accent} />
      <circle cx={200} cy={200} r={8} fill={MIST} />
    </>
  );
}

/** v2.5: the iris, closed until the locks line up. */
function GateEmblem(props: EmblemProps) {
  const { accent, accentAlt = accent } = props.phase;
  const level = levelsOf(props);
  const isOpen = props.shown > 1;
  const apothem = isOpen ? 1.14 : 0.12;
  const swivel = isOpen ? 29 : -14;
  const corner = apothem / Math.cos(Math.PI / 8);
  const lip = Array.from({ length: 8 }, (_, blade) => {
    const [x, y] = polar(swivel + 22.5 + blade * 45, corner);
    return `${sx(x).toFixed(1)},${sy(y).toFixed(1)}`;
  }).join(" ");
  return (
    <>
      <Ring r={1.9} stroke={accent} />
      <Ring r={2.0} stroke={accent} opacity={0.4} />
      {Array.from({ length: 8 }, (_, blade) => {
        const [x, y] = polar(swivel + 22.5 + blade * 45, corner);
        const [ex, ey] = polar(swivel + 22.5 + blade * 45 + (isOpen ? 38 : 58), 1.9);
        return <Line key={blade} from={[x, y]} to={[ex, ey]} stroke={accent} opacity={0.45} />;
      })}
      <polygon points={lip} stroke={MIST} fill={isOpen ? accentAlt : "none"} fillOpacity={0.08} {...hair} />
      {[2.14, 2.32, 2.5].map((r, index) => (
        <g key={r} transform={`rotate(${props.shown > 1 ? 0 : [-70, 55, -120][index] ?? 0} 200 200)`}>
          <Arc r={r} from={113} to={427} stroke={index === 1 ? accentAlt : accent} opacity={Math.max(level(1), 0.4)} />
        </g>
      ))}
      <g opacity={level(0)}>
        {[214, 242, 270, 298, 326].map((angle) => {
          const [x, y] = polar(angle, 2.96);
          return <Tag key={angle} x={x} y={y} size={10} fill={accent}>{"{ }"}</Tag>;
        })}
      </g>
      <g opacity={level(2)}>
        {([[-1.3, -0.72], [0, -1.08], [1.3, -0.72]] as const).map((source) => (
          <Node key={source.join()} at={source} r={0.11} color={accentAlt} />
        ))}
        {([[-2.85, 1.3], [2.85, 1.3]] as const).map((agent) => (
          <g key={agent.join()}>
            <path d={`M${sx(agent[0])} ${sy(agent[1])}Q${sx(0)} ${sy(0.2)} ${sx(-agent[0] * 0.45)} ${sy(-0.72)}`} stroke={accent} {...open} />
            <Node at={agent} r={0.13} color={MIST} />
          </g>
        ))}
      </g>
    </>
  );
}

/** v3.0: a browser window, then the surfaces it becomes. */
function PostBrowserEmblem(props: EmblemProps) {
  const { accent, accentAlt = accent } = props.phase;
  const level = levelsOf(props);
  const spatial = props.shown > 0;
  const blocks: ReadonlyArray<readonly [home: readonly [number, number, number, number], away: readonly [number, number, number, number]]> = [
    [[1.35, 0.3, 1.9, 1.24], [-2.35, 1.05, 1.96, 1.28]],
    [[-1.3, 0.38, 2.1, 1.0], [2.35, 1.3, 2.0, 1.0]],
    [[-1.95, -0.44, 0.8, 0.24], [2.5, 0.12, 1.0, 0.29]],
    [[-1.62, -1.14, 1.48, 0.72], [-2.55, -0.7, 1.48, 0.8]],
    [[0, -1.14, 1.48, 0.72], [0, 2.45, 1.6, 0.76]],
    [[1.62, -1.14, 1.48, 0.72], [2.15, -1.55, 1.48, 0.8]],
  ];
  return (
    <>
      {!spatial && (
        <g opacity={0.75}>
          <Plate at={[0, 0]} w={5.2} h={3.4} stroke={MIST} r={6} />
          <Line from={[-2.6, 1.3]} to={[2.6, 1.3]} stroke={MIST} />
          {[-2.3, -2.12, -1.94].map((x) => (
            <circle key={x} cx={sx(x)} cy={sy(1.5)} r={2} stroke={MIST} {...open} />
          ))}
          <Plate at={[0.78, 1.5]} w={2.56} h={0.2} stroke={MIST} r={5} />
        </g>
      )}
      {blocks.map(([home, away], index) => {
        const [x, y, w, h] = spatial ? away : home;
        return (
          <g key={index}>
            <Plate at={[x, y]} w={w} h={h} stroke={spatial ? accentAlt : MIST} opacity={spatial ? 1 : 0.6} r={spatial ? 7 : 3} fill={spatial ? "#0B0B12" : "none"} />
            <Line from={[x - w * 0.36, y + h * 0.12]} to={[x + w * 0.2, y + h * 0.12]} stroke={spatial ? accentAlt : MIST} opacity={0.6} />
            <Line from={[x - w * 0.36, y - h * 0.14]} to={[x + w * 0.02, y - h * 0.14]} stroke={spatial ? accentAlt : MIST} opacity={0.4} />
          </g>
        );
      })}
      <g opacity={level(0)}>
        {[0.34, 0.5, 0.66].map((r) => (
          <Ring key={r} r={r} at={[0, -0.15]} stroke={accentAlt} />
        ))}
        <Line from={[-1.28, -0.15]} to={[-0.7, -0.15]} stroke={accent} />
        <Line from={[1.28, -0.15]} to={[0.7, -0.15]} stroke={accentAlt} />
        <Node at={[-1.28, -0.15]} r={0.12} color={MIST} />
        <Node at={[1.28, -0.15]} r={0.12} color={MIST} />
        <Tag x={-0.98} y={0.45} fill={accentAlt}>x402</Tag>
        <Tag x={0} y={0.79} fill={accentAlt}>UCP</Tag>
        <Tag x={0.98} y={0.45} fill={accentAlt}>ACP</Tag>
        <circle cx={sx(0)} cy={sy(-0.15)} r={5} fill={props.shown > 0 ? MINT : MIST} />
      </g>
      <g opacity={level(1)}>
        {[1.5, 2.3, 3.1].map((r) => (
          <ellipse key={r} cx={200} cy={sy(-3.1)} rx={r * UNIT} ry={r * UNIT * 0.16} stroke={accent} strokeOpacity={0.6} {...open} />
        ))}
      </g>
    </>
  );
}

/**
 * The road itself, for the intro and the exit. From the start every milestone
 * stands on it as a beacon, receding to the horizon; past the last of them
 * only the road is left, still running on toward the light.
 */
function RoadEmblem({ frontier }: { frontier: boolean }) {
  const horizon = 196;
  /** A point on the road at a nearness of 0 (the horizon) to 1 (the eye). */
  const onRoad = (near: number): [number, number] => [200 - 96 * near, horizon + 176 * near];
  const [nearX, nearY] = onRoad(1.06);
  return (
    <>
      <circle cx={200} cy={horizon} r={frontier ? 170 : 96} fill="url(#roadmap-dawn)" />
      <line x1={10} y1={horizon} x2={390} y2={horizon} stroke={MIST} strokeOpacity={0.4} {...open} />
      <path d={`M200 ${horizon}L${nearX - 150} ${nearY}M200 ${horizon}L${nearX + 150} ${nearY}`} stroke={MIST} strokeOpacity={0.12} {...open} />
      <line x1={200} y1={horizon} x2={nearX} y2={nearY} stroke={MIST} strokeOpacity={0.55} strokeDasharray="7 7" {...open} />
      {!frontier &&
        ROADMAP_PHASES.map((phase, index) => {
          // Equal steps along the road shrink toward the vanishing point.
          const near = 1 / (1 + index * 0.75);
          const [x, foot] = onRoad(near);
          const head = 7 * near + 2;
          return (
            <g key={phase.id} opacity={0.45 + 0.55 * near}>
              <line x1={x} y1={foot} x2={x} y2={foot - 96 * near} stroke={phase.accent} {...open} />
              <path
                d={`M${x} ${foot - 96 * near - head * 2}l${head} ${head}l${-head} ${head}l${-head} ${-head}z`}
                fill={phase.status === "live" ? phase.accent : "#06060A"}
                stroke={phase.accent}
                {...hair}
              />
            </g>
          );
        })}
    </>
  );
}

/**
 * Still emblems by exhibit key (`RoadmapPhase.exhibit`). A key that is not
 * here gets the waypoint, exactly as in the WebGL registry.
 */
const EMBLEMS: Readonly<Record<string, (props: EmblemProps) => ReactNode>> = {
  "compiler-core": CompilerEmblem,
  "deep-crawl": CrawlEmblem,
  "sovereign-gateway": GatewayEmblem,
  constellation: ConstellationEmblem,
  "permission-gate": GateEmblem,
  "post-browser": PostBrowserEmblem,
};

export function RoadmapFallbackArt({ stop, shown }: { stop: number; shown: number }) {
  const phase = ROADMAP_PHASES[stop];
  const Emblem = phase && Object.prototype.hasOwnProperty.call(EMBLEMS, phase.exhibit) ? EMBLEMS[phase.exhibit] : undefined;
  return (
    <div
      className={cn(
        "absolute flex items-center justify-center",
        "inset-x-0 top-[var(--nav-height)] h-[calc(var(--copy-top,45%)-var(--nav-height)-0.75rem)] px-6 py-2",
        "lg:inset-y-0 lg:left-auto lg:right-14 lg:top-0 lg:h-auto lg:w-[min(52%,46rem)] lg:px-6 lg:py-[calc(var(--nav-height)+1.5rem)]",
      )}
    >
      <svg viewBox="0 0 400 400" aria-hidden="true" className="block h-full max-h-[44rem] w-full">
        <defs>
          <radialGradient id="roadmap-dawn">
            <stop offset="0" stopColor="#FFC871" stopOpacity={0.5} />
            <stop offset="0.35" stopColor="#FF8A3D" stopOpacity={0.14} />
            <stop offset="1" stopColor="#FF8A3D" stopOpacity={0} />
          </radialGradient>
        </defs>
        {phase ? (
          Emblem ? <Emblem phase={phase} shown={shown} /> : <WaypointEmblem phase={phase} shown={shown} />
        ) : (
          <RoadEmblem frontier={stop !== INTRO_STOP} />
        )}
      </svg>
    </div>
  );
}

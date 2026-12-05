import type { ReactNode } from "react";
import { HUD_CARD, SURFACE_ENDPOINT } from "@/components/three/sensory/outputCardTexture";
import { cn } from "@/lib/utils/cn";
import { IsometricStackArt } from "./IsometricStackArt";
import { AGENTS, KIT_COLUMNS, KIT_FILE_COUNT } from "./stageLayout";
import type { StoryAct } from "./types";

/*
 * Still twin of the WebGL scene, for reduced motion and for browsers without
 * WebGL: one vector drawing per act, swapped as the act changes. Acts 01-05
 * are the isometric audit stack with its plate in focus; acts 06-08 are flat
 * elevations of the open stage (the kit array, the two doors, the optical
 * pane), drawn from the same layout and copy as the 3D set pieces. Decorative
 * like the canvas it stands in for: the editorial overlay carries the words.
 */

const LINE = "rgba(230, 233, 245, 0.2)";
const FAINT = "rgba(230, 233, 245, 0.1)";
const MIST = "#E6E9F5";
const GRAPHITE = "#9BA3B3";
const KIT = "#D96B96";
const MINT = "#34D399";
const EMBER = "#FF8A3D";
const INDIGO = "#8A7CFF";
const MONO = "var(--font-jetbrains-mono), ui-monospace, monospace";
const DISPLAY = "var(--font-sora), ui-sans-serif, system-ui, sans-serif";
/** One-pixel strokes at any size; `open` shapes are outlines only. */
const hair = { strokeWidth: 1, vectorEffect: "non-scaling-stroke" } as const;
const open = { fill: "none", ...hair } as const;

function Stage({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <svg viewBox="0 0 440 330" aria-hidden="true" className={cn("block", className)}>
      {children}
    </svg>
  );
}

/** The endpoint plaque shared by acts 07 and 08. */
function Plaque({ y }: { y: number }) {
  return (
    <g fontFamily={MONO} fontSize={8.5}>
      <rect x={78} y={y} width={284} height={24} rx={12} fill="#08080D" stroke={EMBER} strokeOpacity={0.55} {...hair} />
      <text x={92} y={y + 15} fill="#FFB27A">
        {SURFACE_ENDPOINT.method}
      </text>
      <text x={118} y={y + 15} fill={MIST}>
        {SURFACE_ENDPOINT.path}
      </text>
      <circle cx={292} cy={y + 12} r={2.5} fill={MINT} />
      <text x={298} y={y + 15} fill={MINT}>
        {SURFACE_ENDPOINT.status}
      </text>
      <text x={350} y={y + 15} fill={GRAPHITE} textAnchor="end">
        {`${SURFACE_ENDPOINT.tools.length} tools`}
      </text>
    </g>
  );
}

/** 06 Compile: ten verified file blueprints in two rows around the beam. */
function KitArt({ className }: { className?: string }) {
  const width = 58;
  const height = 80;
  const ear = 13;
  const sheets = Array.from({ length: KIT_FILE_COUNT }, (_, file) => {
    const column = file % KIT_COLUMNS;
    const row = Math.floor(file / KIT_COLUMNS);
    return { file, x: 220 + (column - (KIT_COLUMNS - 1) / 2) * 78 - width / 2, y: row === 0 ? 62 : 180 };
  });
  return (
    <Stage className={className}>
      <line x1={220} y1={8} x2={220} y2={322} stroke={EMBER} strokeOpacity={0.45} {...open} />
      {sheets.map(({ file, x, y }) => (
        <g key={file}>
          <path
            d={`M${x} ${y}H${x + width - ear}L${x + width} ${y + ear}V${y + height}H${x}Z`}
            fill="#101018"
            fillOpacity={0.9}
            stroke={MINT}
            strokeOpacity={0.75}
            strokeLinejoin="round"
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
          />
          <path d={`M${x + width - ear} ${y}V${y + ear}H${x + width}`} stroke={MINT} strokeOpacity={0.5} {...open} />
          <rect x={x + 8} y={y + 10} width={6} height={6} rx={1.5} fill={KIT} />
          {[26, 36, 46].map((offset, line) => (
            <line key={offset} x1={x + 8} y1={y + offset} x2={x + 8 + [34, 26, 18][line]!} y2={y + offset} stroke={MIST} strokeOpacity={0.4} {...open} />
          ))}
          <path d={`M${x + 36} ${y + 66}l4 4l8 -9`} stroke={MINT} strokeLinecap="round" strokeLinejoin="round" {...open} strokeWidth={1.5} />
        </g>
      ))}
      <g fontFamily={MONO} fontSize={9.5} fill={GRAPHITE}>
        <text x={35} y={52}>llms.txt</text>
        <text x={405} y={52} textAnchor="end">mcp-server-starter.ts</text>
        <text x={35} y={278}>markdown-middleware.ts</text>
        <text x={405} y={278} textAnchor="end" fill={MINT}>MANIFEST.sha256</text>
      </g>
    </Stage>
  );
}

/** 07 Deploy: the untouched storefront and, beside it, the live door that answers three agents. */
function SecondDoorArt({ className }: { className?: string }) {
  const core = { x: 238, y: 140 };
  const nodes = [
    { x: 372, y: 78 },
    { x: 404, y: 140 },
    { x: 372, y: 202 },
  ];
  return (
    <Stage className={className}>
      <line x1={10} y1={232} x2={430} y2={232} stroke={LINE} {...open} />
      <line x1={core.x} y1={6} x2={core.x} y2={core.y - 30} stroke={EMBER} strokeOpacity={0.45} {...open} />

      {/* The storefront: calm and dim. */}
      <g stroke={LINE} {...open}>
        <rect x={22} y={92} width={132} height={96} rx={8} />
        <line x1={22} y1={110} x2={154} y2={110} />
        <rect x={34} y={120} width={70} height={30} rx={3} />
        <rect x={112} y={120} width={30} height={30} rx={3} />
        <line x1={34} y1={162} x2={128} y2={162} />
        <line x1={34} y1={172} x2={98} y2={172} />
      </g>
      {[32, 40, 48].map((x) => (
        <circle key={x} cx={x} cy={101} r={2} fill={FAINT} />
      ))}
      <text x={88} y={208} textAnchor="middle" fontFamily={MONO} fontSize={9.5} fill={GRAPHITE}>
        storefront untouched
      </text>

      {/* The second door, the core and its filaments. */}
      <rect x={172} y={92} width={132} height={96} rx={8} fill={EMBER} fillOpacity={0.06} stroke={EMBER} strokeOpacity={0.9} {...hair} strokeWidth={1.5} />
      {nodes.map((node, agent) => (
        <path
          key={AGENTS[agent]}
          d={`M${core.x} ${core.y}Q${(core.x + node.x) / 2} ${(core.y + node.y) / 2 + (agent - 1) * 16 - 10} ${node.x - 9} ${node.y}`}
          stroke={INDIGO}
          strokeOpacity={0.75}
          {...open}
        />
      ))}
      <circle cx={core.x} cy={core.y} r={28} stroke={INDIGO} strokeOpacity={0.6} {...open} />
      <circle cx={core.x} cy={core.y} r={18} stroke={EMBER} strokeOpacity={0.8} {...open} />
      <circle cx={core.x} cy={core.y} r={6} fill="#FFC871" />
      {nodes.map((node, agent) => (
        <g key={AGENTS[agent]}>
          <circle cx={node.x} cy={node.y} r={9} stroke={INDIGO} {...open} />
          <circle cx={node.x} cy={node.y} r={2.5} fill={MIST} />
          <text x={node.x} y={node.y - 16} textAnchor="middle" fontFamily={MONO} fontSize={10} fill="#C9CEDB">
            {AGENTS[agent]}
          </text>
        </g>
      ))}
      <Plaque y={250} />
    </Stage>
  );
}

/** 08 Ambient: the verified buyer card as a virtual image in an optical pane, projected from the surface. */
function AmbientArt({ className }: { className?: string }) {
  return (
    <Stage className={className}>
      <line x1={10} y1={238} x2={430} y2={238} stroke={LINE} {...open} />
      <path d="M186 270L104 222H336L254 270Z" fill={EMBER} fillOpacity={0.09} />
      <rect x={70} y={36} width={300} height={184} rx={16} fill="#0B0B12" fillOpacity={0.92} stroke="rgba(230, 233, 245, 0.5)" {...hair} strokeWidth={1.25} />
      <rect x={75} y={41} width={290} height={174} rx={12} stroke={FAINT} {...open} />

      <g fontFamily={MONO}>
        <text x={92} y={66} fontSize={8} letterSpacing={1} fill={GRAPHITE}>
          {HUD_CARD.eyebrow}
        </text>
        <circle cx={322} cy={63} r={2.5} fill={MINT} />
        <text x={348} y={66} fontSize={8} letterSpacing={1} fill={MINT} textAnchor="end">
          {HUD_CARD.status}
        </text>
        <text x={92} y={122} fontSize={9} fill="#7D8597">
          {HUD_CARD.source}
        </text>
        <text x={92} y={164} fontSize={27} fontWeight={600} fill="#F5F6FA">
          {HUD_CARD.price}
        </text>
        <text x={196} y={164} fontSize={10} fill={GRAPHITE}>
          {HUD_CARD.unit}
        </text>
        <text x={348} y={198} fontSize={8} fill="#FFB27A" textAnchor="end">
          {`${HUD_CARD.channel} · ${HUD_CARD.tool}`}
        </text>
      </g>
      <text x={92} y={106} fontFamily={DISPLAY} fontSize={24} fontWeight={600} fill="#F5F6FA">
        {HUD_CARD.title}
      </text>
      <path d="M270 158l3.5 3.5l7 -8" stroke={MINT} strokeLinecap="round" strokeLinejoin="round" {...open} strokeWidth={1.5} />
      <text x={348} y={164} fontSize={9.5} fontWeight={600} fill={MINT} textAnchor="end">
        {HUD_CARD.proof}
      </text>
      <line x1={92} y1={178} x2={348} y2={178} stroke={FAINT} {...open} />
      <rect x={92} y={186} width={112} height={18} rx={9} stroke="rgba(245, 246, 250, 0.5)" {...open} />
      <text x={148} y={198.5} fontSize={8.5} fontWeight={600} fill="#F5F6FA" textAnchor="middle">
        {HUD_CARD.action}
      </text>
      <Plaque y={270} />
    </Stage>
  );
}

interface StoryFallbackArtProps {
  /** Act in view, 0..7. */
  act: StoryAct;
  className?: string;
}

export function StoryFallbackArt({ act, className }: StoryFallbackArtProps) {
  if (act === 5) return <KitArt className={className} />;
  if (act === 6) return <SecondDoorArt className={className} />;
  if (act === 7) return <AmbientArt className={className} />;
  return <IsometricStackArt activeIndex={act} gap={0.5} className={className} />;
}

import { createCompilerCore } from "./compilerCore";
import { createConstellation } from "./constellation";
import { createDeepCrawl } from "./deepCrawl";
import { createPermissionGate } from "./permissionGate";
import { createPostBrowser } from "./postBrowser";
import { createSovereignGateway } from "./sovereignGateway";
import type { ExhibitFactory } from "./types";
import { createWaypoint } from "./waypoint";

/*
 * The exhibit registry: `RoadmapPhase.exhibit` is a key into this map. A
 * milestone whose key is not here (or that has no sculpture of its own yet)
 * gets the generic waypoint, so the roadmap can grow by data alone and a
 * bespoke exhibit is one module plus one line.
 */
export const EXHIBITS: Readonly<Record<string, ExhibitFactory>> = {
  "compiler-core": createCompilerCore,
  "deep-crawl": createDeepCrawl,
  "sovereign-gateway": createSovereignGateway,
  constellation: createConstellation,
  "permission-gate": createPermissionGate,
  "post-browser": createPostBrowser,
};

/** The exhibit every unregistered milestone falls back to. */
export const DEFAULT_EXHIBIT: ExhibitFactory = createWaypoint;

export function hasExhibit(id: string): boolean {
  return Object.prototype.hasOwnProperty.call(EXHIBITS, id);
}

export function resolveExhibit(id: string): ExhibitFactory {
  return (hasExhibit(id) ? EXHIBITS[id] : undefined) ?? DEFAULT_EXHIBIT;
}

export type { Exhibit, ExhibitContext, ExhibitFactory, ExhibitFrame } from "./types";

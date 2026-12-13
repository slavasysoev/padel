// The glass panes of the walls: a hard enough ball cracks a pane, and cracks add up until the
// pane gives way and the ball flies through it, out of the court.
import {
  backWallHeight,
  courtLength,
  courtWidth,
  sideGlassLength,
  sideWallHeight,
} from '../../config/court.js';
import { glass } from '../../config/physics.js';
import { backPostStep, sidePostStep } from '../../config/venue.js';
import { countDown } from '../../utils/math.js';
import { CourtWall, type Ball, type WallHit } from '../types.js';
import type { Position } from '../../utils/geometry.js';

/** A crack spreading from where the ball struck: `along` the wall and `z` up it, m; `size` 0..1. */
export type Crack = { along: number; z: number; size: number };

/** A pane between two posts: from `from` to `to` along its wall, m (x on a back wall, y on a side wall). */
export type GlassPane = {
  wall: CourtWall;
  from: number;
  to: number;
  height: number;
  /** 1 — whole; it breaks at 0. */
  strength: number;
  cracks: Crack[];
  /** The pane trembles after a hit, s: the harder the hit, the longer and the stronger. */
  trembleRemaining: number;
  isBroken: boolean;
};

export const glassPanes: GlassPane[] = makePanes();

function makePanes(): GlassPane[] {
  const panes: GlassPane[] = [];
  const addPanes = (
    wall: CourtWall,
    start: number,
    length: number,
    step: number,
    height: number,
  ): void => {
    for (let index = 0; index < Math.round(length / step); index++) {
      const from = start + index * step;
      panes.push({
        wall,
        from,
        to: from + step,
        height,
        strength: 1,
        cracks: [],
        trembleRemaining: 0,
        isBroken: false,
      });
    }
  };
  for (const wall of [CourtWall.Far, CourtWall.Near]) {
    addPanes(wall, 0, courtWidth, backPostStep, backWallHeight);
  }
  // Glass at the back of the side walls, chain-link mesh between.
  for (const wall of [CourtWall.Left, CourtWall.Right]) {
    addPanes(wall, 0, sideGlassLength, sidePostStep, sideWallHeight);
    addPanes(wall, courtLength - sideGlassLength, sideGlassLength, sidePostStep, sideWallHeight);
  }
  return panes;
}

export function isBackWall(wall: CourtWall): boolean {
  return wall === CourtWall.Far || wall === CourtWall.Near;
}

/** Where along its wall a point is, m. */
export function alongWall(wall: CourtWall, point: Position): number {
  return isBackWall(wall) ? point.x : point.y;
}

/** The glass at `along` the wall; null — the mesh. */
export function paneAt(wall: CourtWall, along: number): GlassPane | null {
  return (
    glassPanes.find((pane) => pane.wall === wall && along >= pane.from && along <= pane.to) ?? null
  );
}

/**
 * The ball struck the wall: it shakes the pane there; faster than `glass.crackSpeed`, it cracks
 * it, taking strength by how much faster; a pane out of strength breaks and the ball flies on
 * through it. Returns the pane it cracked; null — none (too slow, or the mesh).
 */
export function strikeGlass(wallHit: WallHit, ball: Ball): GlassPane | null {
  const { wall, impactSpeed } = wallHit;
  const along = alongWall(wall, ball);
  const pane = paneAt(wall, along);
  if (!pane || pane.isBroken) {
    return null;
  }
  shakePane(pane, impactSpeed);
  if (impactSpeed <= glass.crackSpeed) {
    return null;
  }
  const damage = (impactSpeed - glass.crackSpeed) / (glass.breakSpeed - glass.crackSpeed);
  pane.strength -= damage;
  pane.cracks.push({ along, z: Math.min(ball.z, pane.height), size: Math.min(1, damage) });
  if (pane.strength <= 0) {
    pane.isBroken = true;
    flyThrough(ball, wall, impactSpeed);
  }
  return pane;
}

/** The pane trembles after being struck at `speed` m/s straight into it. */
export function shakePane(pane: GlassPane, speed: number): void {
  const tremble = glass.trembleTime * Math.min(1, speed / glass.crackSpeed);
  pane.trembleRemaining = Math.max(pane.trembleRemaining, tremble);
}

/** Undoes the bounce: the ball goes on out through the broken pane, slowed by it. */
function flyThrough(ball: Ball, wall: CourtWall, impactSpeed: number): void {
  const speed = impactSpeed * glass.throughSpeed;
  if (isBackWall(wall)) {
    ball.velocityY = wall === CourtWall.Far ? -speed : speed;
  } else {
    ball.velocityX = wall === CourtWall.Left ? -speed : speed;
  }
  ball.isOut = true;
}

export function updateGlass(deltaTime: number): void {
  for (const pane of glassPanes) {
    pane.trembleRemaining = countDown(pane.trembleRemaining, deltaTime);
  }
}

/** Broken panes are replaced with new ones before the next serve; cracked ones stay. */
export function replaceBrokenGlass(): void {
  for (const pane of glassPanes) {
    if (pane.isBroken) {
      renewPane(pane);
    }
  }
}

/** A new match starts with all the glass new. */
export function renewAllGlass(): void {
  glassPanes.forEach(renewPane);
}

function renewPane(pane: GlassPane): void {
  pane.strength = 1;
  pane.cracks = [];
  pane.trembleRemaining = 0;
  pane.isBroken = false;
}

import { segmentRectEntry } from '../world/WorldGeometry';
import { GAME_CONFIG, type Direction4 } from '../config/gameConfig';
import type { WorldPoint, WorldRect } from '../config/worldData';
import { resolveFacing } from './MovementSystem';

export type FoxState = 'PATROL' | 'ALERT' | 'CHASE' | 'SEARCH';

export interface FoxPerceptionInput {
  foxX: number;
  foxY: number;
  playerX: number;
  playerY: number;
  playerInCover: boolean;
  obstacles: readonly WorldRect[];
}

export interface FoxStepResult {
  state: FoxState;
  previousState: FoxState;
  vx: number;
  vy: number;
  facing: Direction4;
  caughtPlayer: boolean;
  enteredAlert: boolean;
  distanceToPlayer: number;
  canSeePlayer: boolean;
  targetPoint: WorldPoint;
}

export interface FoxAIConfig {
  patrolSpeed: number;
  chaseSpeed: number;
  searchSpeed: number;
  detectionRadiusOpen: number;
  detectionRadiusInCover: number;
  loseSightRadius: number;
  catchDistance: number;
  alertDurationSeconds: number;
  searchDurationSeconds: number;
  waypointArrivalDistance: number;
  attackCooldownSeconds: number;
  leashBounds: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  };
}

export function hasLineOfSight(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  obstacles: readonly WorldRect[]
): boolean {
  for (const rect of obstacles) {
    if (segmentRectEntry(fromX, fromY, toX, toY, rect) !== null) {
      return false;
    }
  }
  return true;
}

export function isPointInsideRect(x: number, y: number, rect: WorldRect): boolean {
  return x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;
}

export class FoxStateMachine {
  private readonly waypoints: readonly WorldPoint[];
  private readonly config: FoxAIConfig;
  private state: FoxState = 'PATROL';
  private waypointIndex = 0;
  private stateTimer = 0;
  private attackCooldown = 0;
  private facing: Direction4 = 'left';
  private lastKnownPlayerPos: WorldPoint;

  constructor(waypoints: readonly WorldPoint[], config?: Partial<FoxAIConfig>) {
    if (waypoints.length === 0) {
      throw new Error('FoxStateMachine requires at least one patrol waypoint.');
    }
    this.waypoints = waypoints;
    const first = waypoints[0] as WorldPoint;
    this.lastKnownPlayerPos = { x: first.x, y: first.y };
    this.config = {
      patrolSpeed: config?.patrolSpeed ?? GAME_CONFIG.fox.patrolSpeed,
      chaseSpeed: config?.chaseSpeed ?? GAME_CONFIG.fox.chaseSpeed,
      searchSpeed: config?.searchSpeed ?? GAME_CONFIG.fox.searchSpeed,
      detectionRadiusOpen: config?.detectionRadiusOpen ?? GAME_CONFIG.fox.detectionRadiusOpen,
      detectionRadiusInCover:
        config?.detectionRadiusInCover ?? GAME_CONFIG.fox.detectionRadiusInCover,
      loseSightRadius: config?.loseSightRadius ?? GAME_CONFIG.fox.loseSightRadius,
      catchDistance: config?.catchDistance ?? GAME_CONFIG.fox.catchDistance,
      alertDurationSeconds: config?.alertDurationSeconds ?? GAME_CONFIG.fox.alertDurationSeconds,
      searchDurationSeconds: config?.searchDurationSeconds ?? GAME_CONFIG.fox.searchDurationSeconds,
      waypointArrivalDistance:
        config?.waypointArrivalDistance ?? GAME_CONFIG.fox.waypointArrivalDistance,
      attackCooldownSeconds: config?.attackCooldownSeconds ?? GAME_CONFIG.fox.attackCooldownSeconds,
      leashBounds: config?.leashBounds ?? GAME_CONFIG.fox.leashBounds
    };
  }

  public getState(): FoxState {
    return this.state;
  }

  public getCurrentWaypoint(): WorldPoint {
    return this.waypoints[this.waypointIndex] ?? (this.waypoints[0] as WorldPoint);
  }

  public getWaypoints(): readonly WorldPoint[] {
    return this.waypoints;
  }

  public resetToPatrol(): void {
    this.state = 'PATROL';
    this.stateTimer = 0;
    this.attackCooldown = this.config.attackCooldownSeconds;
  }

  public step(deltaSeconds: number, input: FoxPerceptionInput): FoxStepResult {
    const previousState = this.state;
    if (this.attackCooldown > 0) {
      this.attackCooldown = Math.max(0, this.attackCooldown - deltaSeconds);
    }

    const distanceToPlayer = Math.hypot(input.playerX - input.foxX, input.playerY - input.foxY);
    const playerWithinTerritory = this.isWithinLeash(input.playerX, input.playerY);
    const detectionRadius = input.playerInCover
      ? this.config.detectionRadiusInCover
      : this.config.detectionRadiusOpen;

    const lineClear =
      distanceToPlayer <= this.config.loseSightRadius &&
      hasLineOfSight(input.foxX, input.foxY, input.playerX, input.playerY, input.obstacles);

    const canDetectPlayer =
      this.attackCooldown <= 0 &&
      playerWithinTerritory &&
      distanceToPlayer <= detectionRadius &&
      lineClear;

    const canMaintainChase =
      this.attackCooldown <= 0 &&
      playerWithinTerritory &&
      !input.playerInCover &&
      distanceToPlayer <= this.config.loseSightRadius &&
      lineClear;

    let vx = 0;
    let vy = 0;
    let caughtPlayer = false;
    let targetPoint: WorldPoint = this.getCurrentWaypoint();

    switch (this.state) {
      case 'PATROL': {
        if (canDetectPlayer) {
          this.state = 'ALERT';
          this.stateTimer = this.config.alertDurationSeconds;
          this.lastKnownPlayerPos = { x: input.playerX, y: input.playerY };
          targetPoint = this.lastKnownPlayerPos;
          this.facing = resolveFacing(
            input.playerX - input.foxX,
            input.playerY - input.foxY,
            this.facing
          );
          break;
        }

        const wp = this.getCurrentWaypoint();
        targetPoint = wp;
        const distToWp = Math.hypot(wp.x - input.foxX, wp.y - input.foxY);
        if (distToWp <= this.config.waypointArrivalDistance) {
          this.waypointIndex = (this.waypointIndex + 1) % this.waypoints.length;
        } else {
          const vel = this.moveToward(input.foxX, input.foxY, wp.x, wp.y, this.config.patrolSpeed);
          vx = vel.vx;
          vy = vel.vy;
          this.facing = resolveFacing(vx, vy, this.facing);
        }
        break;
      }

      case 'ALERT': {
        this.stateTimer -= deltaSeconds;
        targetPoint = this.lastKnownPlayerPos;
        if (canDetectPlayer) {
          this.lastKnownPlayerPos = { x: input.playerX, y: input.playerY };
        }
        this.facing = resolveFacing(
          this.lastKnownPlayerPos.x - input.foxX,
          this.lastKnownPlayerPos.y - input.foxY,
          this.facing
        );

        if (this.stateTimer <= 0) {
          if (canDetectPlayer || canMaintainChase) {
            this.state = 'CHASE';
            const vel = this.moveToward(
              input.foxX,
              input.foxY,
              this.lastKnownPlayerPos.x,
              this.lastKnownPlayerPos.y,
              this.config.chaseSpeed
            );
            vx = vel.vx;
            vy = vel.vy;
            this.facing = resolveFacing(vx, vy, this.facing);
          } else {
            this.state = 'SEARCH';
            this.stateTimer = this.config.searchDurationSeconds;
          }
        }
        break;
      }

      case 'CHASE': {
        if (canMaintainChase || canDetectPlayer) {
          this.lastKnownPlayerPos = { x: input.playerX, y: input.playerY };
          targetPoint = this.lastKnownPlayerPos;

          if (distanceToPlayer <= this.config.catchDistance && this.attackCooldown <= 0) {
            caughtPlayer = true;
            this.state = 'PATROL';
            this.stateTimer = 0;
            this.attackCooldown = this.config.attackCooldownSeconds;
            vx = 0;
            vy = 0;
            break;
          }

          const vel = this.moveToward(
            input.foxX,
            input.foxY,
            this.lastKnownPlayerPos.x,
            this.lastKnownPlayerPos.y,
            this.config.chaseSpeed
          );
          vx = vel.vx;
          vy = vel.vy;
          this.facing = resolveFacing(vx, vy, this.facing);
        } else {
          this.state = 'SEARCH';
          this.stateTimer = this.config.searchDurationSeconds;
          targetPoint = this.lastKnownPlayerPos;
        }
        break;
      }

      case 'SEARCH': {
        if (canDetectPlayer) {
          this.state = 'CHASE';
          this.lastKnownPlayerPos = { x: input.playerX, y: input.playerY };
          targetPoint = this.lastKnownPlayerPos;
          break;
        }

        targetPoint = this.lastKnownPlayerPos;
        const distToLast = Math.hypot(
          this.lastKnownPlayerPos.x - input.foxX,
          this.lastKnownPlayerPos.y - input.foxY
        );

        if (distToLast > this.config.waypointArrivalDistance) {
          const vel = this.moveToward(
            input.foxX,
            input.foxY,
            this.lastKnownPlayerPos.x,
            this.lastKnownPlayerPos.y,
            this.config.searchSpeed
          );
          vx = vel.vx;
          vy = vel.vy;
          this.facing = resolveFacing(vx, vy, this.facing);
        } else {
          // Pause and look around while sniffing the spot
          this.stateTimer -= deltaSeconds;
          this.facing = Math.floor(this.stateTimer * 2) % 2 === 0 ? 'left' : 'right';
        }

        // Also count down slowly if stuck or unable to reach exact spot
        this.stateTimer -= deltaSeconds * 0.35;
        if (this.stateTimer <= 0) {
          this.state = 'PATROL';
          this.stateTimer = 0;
        }
        break;
      }
    }

    return {
      state: this.state,
      previousState,
      vx,
      vy,
      facing: this.facing,
      caughtPlayer,
      enteredAlert: previousState !== 'ALERT' && this.state === 'ALERT',
      distanceToPlayer,
      canSeePlayer: canDetectPlayer || (this.state === 'CHASE' && canMaintainChase),
      targetPoint
    };
  }

  private moveToward(
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    speed: number
  ): { vx: number; vy: number } {
    const dx = toX - fromX;
    const dy = toY - fromY;
    const dist = Math.hypot(dx, dy);
    if (dist < 1e-4) {
      return { vx: 0, vy: 0 };
    }
    return {
      vx: (dx / dist) * speed,
      vy: (dy / dist) * speed
    };
  }

  private isWithinLeash(x: number, y: number): boolean {
    const b = this.config.leashBounds;
    return x >= b.minX && x <= b.maxX && y >= b.minY && y <= b.maxY;
  }
}

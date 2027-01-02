/**
 * Unified, Anti-Stick Input Control Module for Lambo Moon Jump.
 *
 * Viewport Control Contract:
 *  - Bottom-center translucent vertical SLAM button (compact height) -> direct-hold `'slam'` dive.
 *  - Wider lower-middle gesture zone (strictly below the vertical midpoint, y >= 50%) ->
 *    deliberate downward swipe smoothly triggers a latched Boost Slam until landing.
 *    Swiping above the middle of the screen or on outer left/right wings never misfires a slam.
 *  - All remaining screen area (left half / right half) -> smooth `'left'` / `'right'` steering,
 *    supporting simultaneous 2-finger play (hold SLAM with one thumb while steering with another).
 *  - Physical keyboard codes (`ArrowLeft`/`KeyA`, `ArrowRight`/`KeyD`, `ArrowDown`/`KeyS`)
 *    work seamlessly alongside touch and mouse input without sticking.
 */

export type PointerControlZone = 'left' | 'right' | 'slam';

export interface SlamButtonRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ControlSnapshot {
  left: boolean;
  right: boolean;
  down: boolean;
  horizontalDir: -1 | 0 | 1;
  pointerLeftActive: boolean;
  pointerRightActive: boolean;
  pointerSlamActive: boolean;
  latchedSlam: boolean;
}

const LEFT_CODES = new Set(['ArrowLeft', 'KeyA']);
const RIGHT_CODES = new Set(['ArrowRight', 'KeyD']);
const DOWN_CODES = new Set(['ArrowDown', 'KeyS']);

// Minimum downward drag (CSS px) inside the lower-middle zone to trigger a Boost Slam swipe
const SWIPE_SLAM_MIN_DY = 28;
// Horizontal drag distance after a swipe slam to smoothly resume steering with the same finger
const SWIPE_STEER_RESUME_DX = 38;

/**
 * Computes the shared bottom-center vertical SLAM button rectangle in CSS viewport pixels.
 * 1/3 shorter than the original column (~11.5% viewport height) so it stays extra compact
 * beneath Lambo's lowest safe landing tier.
 */
export function getSlamButtonRect(viewW: number, viewH: number): SlamButtonRect {
  const safeW = Math.max(1, viewW);
  const safeH = Math.max(1, viewH);
  const w = Math.max(52, Math.min(64, Math.round(safeW * 0.145)));
  const bottomInset = 6;
  const h = Math.max(52, Math.round((safeH * 0.175 - bottomInset) * (2 / 3)));
  const y = Math.max(0, safeH - h - bottomInset);
  const x = Math.round((safeW - w) / 2);
  return { x, y, w, h };
}

export function isPointInSlamButton(
  relX: number,
  relY: number,
  viewW: number,
  viewH: number
): boolean {
  const btn = getSlamButtonRect(viewW, viewH);
  return relX >= btn.x && relX <= btn.x + btn.w && relY >= btn.y && relY <= viewH;
}

/**
 * Wider lower-middle zone where a downward swipe gesture can trigger Boost Slam.
 * Strictly capped at the vertical midpoint (y >= 50% of viewport height) and centered
 * wider than the SLAM box (~52% of width, clamped 180..280px) so outer L/R steering
 * edges and the entire upper half of the screen never trigger accidental slams.
 */
export function isPointInLowerMiddleSwipeZone(
  relX: number,
  relY: number,
  viewW: number,
  viewH: number
): boolean {
  const safeW = Math.max(1, viewW);
  const safeH = Math.max(1, viewH);
  if (relY < safeH * 0.5) return false;
  const zoneW = Math.max(180, Math.min(280, Math.round(safeW * 0.52)));
  const minX = (safeW - zoneW) / 2;
  const maxX = minX + zoneW;
  return relX >= minX && relX <= maxX;
}

function normalizeKeyToCode(code: string, key: string): string | null {
  if (LEFT_CODES.has(code) || RIGHT_CODES.has(code) || DOWN_CODES.has(code)) {
    return code;
  }
  const lower = key.toLowerCase();
  if (lower === 'arrowleft' || lower === 'a') return 'KeyA';
  if (lower === 'arrowright' || lower === 'd') return 'KeyD';
  if (lower === 'arrowdown' || lower === 's') return 'KeyS';
  return null;
}

interface ActivePointerState {
  role: 'steer' | 'slam';
  zone: PointerControlZone;
  pointerType: string;
  anchorX: number;
  minY: number;
  swipeEligible: boolean;
  swipeSlamTriggered: boolean;
  suppressSteer: boolean;
}

export class InputController {
  private activeKeys = new Set<string>();
  private activePointers = new Map<number, ActivePointerState>();
  private latchedSlam = false;

  // Recency tie-breakers so opposing inputs never deadlock when overlapped
  private lastKeyHorizontal: -1 | 1 | 0 = 0;
  private lastPointerHorizontal: -1 | 1 | 0 = 0;

  public resolveSteerZone(clientX: number, rect: DOMRect): 'left' | 'right' {
    const relX = clientX - rect.left;
    const width = Math.max(1, rect.width);
    return relX < width * 0.5 ? 'left' : 'right';
  }

  public setKeyDown(code: string, key: string): boolean {
    const normalized = normalizeKeyToCode(code, key);
    if (!normalized) return false;

    this.activeKeys.add(normalized);
    if (LEFT_CODES.has(normalized)) {
      this.lastKeyHorizontal = -1;
    } else if (RIGHT_CODES.has(normalized)) {
      this.lastKeyHorizontal = 1;
    }
    return true;
  }

  public setKeyUp(code: string, key: string): boolean {
    const normalized = normalizeKeyToCode(code, key);
    if (!normalized) return false;

    this.activeKeys.delete(normalized);
    // Also remove paired alias if OS/browser changed `key` vs `code` during modifier shifts
    const lower = key.toLowerCase();
    if (lower === 'arrowleft') this.activeKeys.delete('ArrowLeft');
    if (lower === 'a') this.activeKeys.delete('KeyA');
    if (lower === 'arrowright') this.activeKeys.delete('ArrowRight');
    if (lower === 'd') this.activeKeys.delete('KeyD');
    if (lower === 'arrowdown') this.activeKeys.delete('ArrowDown');
    if (lower === 's') this.activeKeys.delete('KeyS');

    this.refreshKeyHorizontalTieBreaker();
    return true;
  }

  public setPointerDown(
    pointerId: number,
    clientX: number,
    clientY: number,
    rect: DOMRect,
    pointerType = 'touch'
  ): PointerControlZone {
    const relX = clientX - rect.left;
    const relY = clientY - rect.top;

    if (isPointInSlamButton(relX, relY, rect.width, rect.height)) {
      this.activePointers.set(pointerId, {
        role: 'slam',
        zone: 'slam',
        pointerType,
        anchorX: clientX,
        minY: clientY,
        swipeEligible: false,
        swipeSlamTriggered: false,
        suppressSteer: true,
      });
      return 'slam';
    }

    const steerZone = this.resolveSteerZone(clientX, rect);
    const inSwipeZone = isPointInLowerMiddleSwipeZone(relX, relY, rect.width, rect.height);
    this.activePointers.set(pointerId, {
      role: 'steer',
      zone: steerZone,
      pointerType,
      anchorX: clientX,
      minY: clientY,
      swipeEligible: inSwipeZone,
      swipeSlamTriggered: false,
      suppressSteer: false,
    });
    this.lastPointerHorizontal = steerZone === 'left' ? -1 : 1;
    return steerZone;
  }

  /**
   * Updates an active pointer and checks for downward swipe-to-slam inside the wider
   * lower-middle zone (strictly below screen midpoint). Returns `true` when a swipe
   * newly activates Boost Slam.
   */
  public setPointerMove(
    pointerId: number,
    clientX: number,
    clientY: number,
    rect: DOMRect,
    isPrimaryButtonHeld: boolean
  ): boolean {
    const existing = this.activePointers.get(pointerId);
    if (!existing) return false;
    if (!isPrimaryButtonHeld) {
      this.releasePointer(pointerId);
      return false;
    }

    // Direct-hold SLAM pointers remain locked to SLAM while held
    if (existing.role === 'slam') {
      return false;
    }

    const relX = clientX - rect.left;
    const relY = clientY - rect.top;
    const inLowerMiddle = isPointInLowerMiddleSwipeZone(relX, relY, rect.width, rect.height);
    let newlyTriggeredSlam = false;

    if (inLowerMiddle) {
      if (!existing.swipeEligible) {
        // Finger just entered the lower-middle zone — anchor swipe tracking from here
        existing.swipeEligible = true;
        existing.minY = clientY;
        existing.anchorX = clientX;
      } else if (clientY < existing.minY) {
        existing.minY = clientY;
        existing.anchorX = clientX;
      }

      const originRelY = existing.minY - rect.top;
      const dyFromTop = clientY - existing.minY;
      const dxFromAnchor = Math.abs(clientX - existing.anchorX);

      if (
        !existing.swipeSlamTriggered &&
        originRelY >= rect.height * 0.5 &&
        dyFromTop >= SWIPE_SLAM_MIN_DY &&
        dyFromTop >= dxFromAnchor * 0.9
      ) {
        existing.swipeSlamTriggered = true;
        existing.suppressSteer = true;
        existing.anchorX = clientX;
        if (!this.latchedSlam) {
          this.latchedSlam = true;
          newlyTriggeredSlam = true;
        }
        this.refreshPointerHorizontalTieBreaker();
      } else if (
        existing.suppressSteer &&
        Math.abs(clientX - existing.anchorX) >= SWIPE_STEER_RESUME_DX
      ) {
        existing.suppressSteer = false;
      }
    } else {
      // Outside lower-middle zone (e.g. top half of screen or outer edges): never swipe-slam
      existing.swipeEligible = false;
      existing.minY = clientY;
      existing.anchorX = clientX;
      if (existing.suppressSteer) {
        existing.suppressSteer = false;
      }
    }

    const nextZone = this.resolveSteerZone(clientX, rect);
    if (existing.zone !== nextZone) {
      existing.zone = nextZone;
      if (!existing.suppressSteer) {
        this.lastPointerHorizontal = nextZone === 'left' ? -1 : 1;
      }
    }

    return newlyTriggeredSlam;
  }

  public releasePointer(pointerId: number): void {
    if (!this.activePointers.delete(pointerId)) return;
    this.refreshPointerHorizontalTieBreaker();
  }

  public clearTouchPointers(): void {
    let removed = false;
    for (const [id, state] of this.activePointers.entries()) {
      if (state.pointerType === 'touch') {
        this.activePointers.delete(id);
        removed = true;
      }
    }
    if (removed) {
      this.refreshPointerHorizontalTieBreaker();
    }
  }

  public clearLatchedSlam(): void {
    this.latchedSlam = false;
    for (const state of this.activePointers.values()) {
      state.swipeSlamTriggered = false;
      if (state.role === 'steer') {
        state.suppressSteer = false;
      }
    }
  }

  public reset(): void {
    this.activeKeys.clear();
    this.activePointers.clear();
    this.latchedSlam = false;
    this.lastKeyHorizontal = 0;
    this.lastPointerHorizontal = 0;
  }

  public hasActivePointer(pointerId: number): boolean {
    return this.activePointers.has(pointerId);
  }

  public getSnapshot(): ControlSnapshot {
    const keyLeft = this.activeKeys.has('ArrowLeft') || this.activeKeys.has('KeyA');
    const keyRight = this.activeKeys.has('ArrowRight') || this.activeKeys.has('KeyD');
    const keyDown = this.activeKeys.has('ArrowDown') || this.activeKeys.has('KeyS');

    let pointerLeftActive = false;
    let pointerRightActive = false;
    let pointerSlamActive = false;

    for (const state of this.activePointers.values()) {
      if (state.role === 'slam') {
        pointerSlamActive = true;
      } else if (!state.suppressSteer) {
        if (state.zone === 'left') pointerLeftActive = true;
        else if (state.zone === 'right') pointerRightActive = true;
      }
    }

    const left = keyLeft || pointerLeftActive;
    const right = keyRight || pointerRightActive;
    const down = keyDown || pointerSlamActive || this.latchedSlam;

    let horizontalDir: -1 | 0 | 1 = 0;
    if (left && !right) {
      horizontalDir = -1;
    } else if (right && !left) {
      horizontalDir = 1;
    } else if (left && right) {
      // Favor the most recently pressed direction instead of freezing or sticking
      if (keyLeft && keyRight && this.lastKeyHorizontal !== 0) {
        horizontalDir = this.lastKeyHorizontal;
      } else if (pointerLeftActive && pointerRightActive && this.lastPointerHorizontal !== 0) {
        horizontalDir = this.lastPointerHorizontal;
      } else if (this.lastKeyHorizontal !== 0) {
        horizontalDir = this.lastKeyHorizontal;
      } else {
        horizontalDir = this.lastPointerHorizontal;
      }
    }

    return {
      left,
      right,
      down,
      horizontalDir,
      pointerLeftActive,
      pointerRightActive,
      pointerSlamActive,
      latchedSlam: this.latchedSlam,
    };
  }

  private refreshKeyHorizontalTieBreaker(): void {
    const keyLeft = this.activeKeys.has('ArrowLeft') || this.activeKeys.has('KeyA');
    const keyRight = this.activeKeys.has('ArrowRight') || this.activeKeys.has('KeyD');
    if (keyLeft && !keyRight) this.lastKeyHorizontal = -1;
    else if (keyRight && !keyLeft) this.lastKeyHorizontal = 1;
    else if (!keyLeft && !keyRight) this.lastKeyHorizontal = 0;
  }

  private refreshPointerHorizontalTieBreaker(): void {
    let hasLeft = false;
    let hasRight = false;
    for (const state of this.activePointers.values()) {
      if (state.role === 'slam' || state.suppressSteer) continue;
      if (state.zone === 'left') hasLeft = true;
      else if (state.zone === 'right') hasRight = true;
    }
    if (hasLeft && !hasRight) this.lastPointerHorizontal = -1;
    else if (hasRight && !hasLeft) this.lastPointerHorizontal = 1;
    else if (!hasLeft && !hasRight) this.lastPointerHorizontal = 0;
  }
}

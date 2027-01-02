/**
 * Unified, Anti-Stick Input Control Module for Lambo Moon Jump.
 *
 * Consolidates physical keyboard codes (`e.code`), multi-touch pointers, and
 * mouse click-and-drag pointers (`pointerId`) into one deterministic state
 * without duplicate directional flags that can drift out of sync.
 *
 * Viewport Zone Contract:
 *  - Bottom 1/12 (`y >= 11/12` of viewport height, 1/3 the height of a quarter strip):
 *    strictly `'down'` (charge straight down), resting neatly just below the first platform.
 *    Never triggers horizontal steering on its own; combine with a second touch
 *    above the line or keyboard Left/Right to steer while diving.
 *  - Upper area (`y < 11/12` of viewport height): left half = `'left'`, right half = `'right'`.
 */

export const DOWN_ZONE_START_RATIO = 11 / 12;

export type PointerControlZone = 'left' | 'right' | 'down';

export interface ControlSnapshot {
  left: boolean;
  right: boolean;
  down: boolean;
  horizontalDir: -1 | 0 | 1;
  pointerLeftActive: boolean;
  pointerRightActive: boolean;
  pointerDownActive: boolean;
}

const LEFT_CODES = new Set(['ArrowLeft', 'KeyA']);
const RIGHT_CODES = new Set(['ArrowRight', 'KeyD']);
const DOWN_CODES = new Set(['ArrowDown', 'KeyS']);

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
  zone: PointerControlZone;
  pointerType: string;
}

export class InputController {
  private activeKeys = new Set<string>();
  private activePointers = new Map<number, ActivePointerState>();

  // Recency tie-breakers so opposing inputs never deadlock when overlapped
  private lastKeyHorizontal: -1 | 1 | 0 = 0;
  private lastPointerHorizontal: -1 | 1 | 0 = 0;

  public resolveZone(clientX: number, clientY: number, rect: DOMRect): PointerControlZone {
    const relY = clientY - rect.top;
    const height = Math.max(1, rect.height);
    if (relY >= height * DOWN_ZONE_START_RATIO) {
      return 'down';
    }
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
    const zone = this.resolveZone(clientX, clientY, rect);
    this.activePointers.set(pointerId, { zone, pointerType });
    if (zone === 'left') this.lastPointerHorizontal = -1;
    else if (zone === 'right') this.lastPointerHorizontal = 1;
    return zone;
  }

  public setPointerMove(
    pointerId: number,
    clientX: number,
    clientY: number,
    rect: DOMRect,
    isPrimaryButtonHeld: boolean
  ): void {
    const existing = this.activePointers.get(pointerId);
    if (!existing) return;
    if (!isPrimaryButtonHeld) {
      this.releasePointer(pointerId);
      return;
    }
    const next = this.resolveZone(clientX, clientY, rect);
    if (existing.zone !== next) {
      this.activePointers.set(pointerId, { zone: next, pointerType: existing.pointerType });
      if (next === 'left') this.lastPointerHorizontal = -1;
      else if (next === 'right') this.lastPointerHorizontal = 1;
      else this.refreshPointerHorizontalTieBreaker();
    }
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

  public reset(): void {
    this.activeKeys.clear();
    this.activePointers.clear();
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
    let pointerDownActive = false;

    for (const { zone } of this.activePointers.values()) {
      if (zone === 'left') pointerLeftActive = true;
      else if (zone === 'right') pointerRightActive = true;
      else if (zone === 'down') pointerDownActive = true;
    }

    const left = keyLeft || pointerLeftActive;
    const right = keyRight || pointerRightActive;
    const down = keyDown || pointerDownActive;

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
      pointerDownActive,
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
    for (const { zone } of this.activePointers.values()) {
      if (zone === 'left') hasLeft = true;
      else if (zone === 'right') hasRight = true;
    }
    if (hasLeft && !hasRight) this.lastPointerHorizontal = -1;
    else if (hasRight && !hasLeft) this.lastPointerHorizontal = 1;
    else if (!hasLeft && !hasRight) this.lastPointerHorizontal = 0;
  }
}

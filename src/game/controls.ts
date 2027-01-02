/**
 * Unified, Anti-Stick Input Control Module for Lambo Moon Jump.
 *
 * Viewport Control Contract:
 *  - Bottom-center translucent vertical SLAM button -> direct-hold `'slam'` dive.
 *  - All remaining screen area (left half / right half, including lower corners) ->
 *    smooth `'left'` / `'right'` steering.
 *  - Role lock on pointerdown:
 *      • Steering fingers never accidentally trigger SLAM if dragged near the bottom.
 *      • Supports simultaneous 2-finger play (hold SLAM with one thumb while steering with another).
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
}

const LEFT_CODES = new Set(['ArrowLeft', 'KeyA']);
const RIGHT_CODES = new Set(['ArrowRight', 'KeyD']);
const DOWN_CODES = new Set(['ArrowDown', 'KeyS']);

/**
 * Computes the shared bottom-center vertical SLAM button rectangle in CSS viewport pixels.
 * Sits cleanly below Lambo's lowest safe landing tier so pressing above Lambo or steering
 * left/right never misfires a slam, and Lambo remains clearly visible through it if he falls.
 */
export function getSlamButtonRect(viewW: number, viewH: number): SlamButtonRect {
  const safeW = Math.max(1, viewW);
  const safeH = Math.max(1, viewH);
  const w = Math.max(52, Math.min(64, Math.round(safeW * 0.145)));
  const topY = Math.round(safeH * 0.825);
  const bottomInset = 6;
  const h = Math.max(76, safeH - topY - bottomInset);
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
  return (
    relX >= btn.x &&
    relX <= btn.x + btn.w &&
    relY >= btn.y &&
    relY <= viewH
  );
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
}

export class InputController {
  private activeKeys = new Set<string>();
  private activePointers = new Map<number, ActivePointerState>();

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
      });
      return 'slam';
    }

    const steerZone = this.resolveSteerZone(clientX, rect);
    this.activePointers.set(pointerId, {
      role: 'steer',
      zone: steerZone,
      pointerType,
    });
    this.lastPointerHorizontal = steerZone === 'left' ? -1 : 1;
    return steerZone;
  }

  public setPointerMove(
    pointerId: number,
    clientX: number,
    _clientY: number,
    rect: DOMRect,
    isPrimaryButtonHeld: boolean
  ): void {
    const existing = this.activePointers.get(pointerId);
    if (!existing) return;
    if (!isPrimaryButtonHeld) {
      this.releasePointer(pointerId);
      return;
    }

    // SLAM pointers stay locked to SLAM while held; steering pointers never misfire into SLAM
    if (existing.role === 'slam') {
      return;
    }

    const nextZone = this.resolveSteerZone(clientX, rect);
    if (existing.zone !== nextZone) {
      existing.zone = nextZone;
      this.lastPointerHorizontal = nextZone === 'left' ? -1 : 1;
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
    let pointerSlamActive = false;

    for (const state of this.activePointers.values()) {
      if (state.role === 'slam') {
        pointerSlamActive = true;
      } else if (state.zone === 'left') {
        pointerLeftActive = true;
      } else if (state.zone === 'right') {
        pointerRightActive = true;
      }
    }

    const left = keyLeft || pointerLeftActive;
    const right = keyRight || pointerRightActive;
    const down = keyDown || pointerSlamActive;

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
      if (state.role === 'slam') continue;
      if (state.zone === 'left') hasLeft = true;
      else if (state.zone === 'right') hasRight = true;
    }
    if (hasLeft && !hasRight) this.lastPointerHorizontal = -1;
    else if (hasRight && !hasLeft) this.lastPointerHorizontal = 1;
    else if (!hasLeft && !hasRight) this.lastPointerHorizontal = 0;
  }
}

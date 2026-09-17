// ============================================================
// PDFWorld Mobile - Gesture Handler
// ============================================================

import {
  GestureConfig,
  GestureEvent,
  GestureType,
  SwipeDirection,
} from '../types';

export class GestureHandler {
  private config: GestureConfig;
  private listeners: Map<GestureType, ((event: GestureEvent) => void)[]> = new Map();
  private touchStart: { x: number; y: number; time: number } | null = null;
  private longPressTimer: ReturnType<typeof setTimeout> | null = null;
  private pinchStartDistance: number = 0;
  private element: HTMLElement;

  constructor(element: HTMLElement, config?: Partial<GestureConfig>) {
    this.element = element;
    this.config = {
      enableSwipe: true,
      enablePinch: true,
      enableRotate: true,
      enableLongPress: true,
      swipeThreshold: 50,
      longPressDelay: 500,
      ...config,
    };

    this.initialize();
  }

  private initialize(): void {
    this.element.addEventListener('touchstart', this.handleTouchStart.bind(this), { passive: false });
    this.element.addEventListener('touchmove', this.handleTouchMove.bind(this), { passive: false });
    this.element.addEventListener('touchend', this.handleTouchEnd.bind(this), { passive: false });
    this.element.addEventListener('touchcancel', this.handleTouchCancel.bind(this), { passive: false });

    this.element.addEventListener('mousedown', this.handleMouseDown.bind(this));
    this.element.addEventListener('mousemove', this.handleMouseMove.bind(this));
    this.element.addEventListener('mouseup', this.handleMouseUp.bind(this));
  }

  private handleTouchStart(event: TouchEvent): void {
    if (event.touches.length === 1) {
      const touch = event.touches[0];
      this.touchStart = {
        x: touch.clientX,
        y: touch.clientY,
        time: Date.now(),
      };

      if (this.config.enableLongPress) {
        this.longPressTimer = setTimeout(() => {
          this.emitGesture({
            type: 'long-press',
            target: event.target as HTMLElement,
            startX: touch.clientX,
            startY: touch.clientY,
            endX: touch.clientX,
            endY: touch.clientY,
            deltaX: 0,
            deltaY: 0,
            duration: this.config.longPressDelay,
            velocity: 0,
          });
        }, this.config.longPressDelay);
      }
    }

    if (event.touches.length === 2 && this.config.enablePinch) {
      this.pinchStartDistance = this.getPinchDistance(event.touches);
    }
  }

  private handleTouchMove(event: TouchEvent): void {
    if (this.longPressTimer) {
      clearTimeout(this.longPressTimer);
      this.longPressTimer = null;
    }

    if (event.touches.length === 2 && this.config.enablePinch) {
      const currentDistance = this.getPinchDistance(event.touches);
      const scale = currentDistance / this.pinchStartDistance;

      this.emitGesture({
        type: 'pinch',
        target: event.target as HTMLElement,
        startX: event.touches[0].clientX,
        startY: event.touches[0].clientY,
        endX: event.touches[1].clientX,
        endY: event.touches[1].clientY,
        deltaX: 0,
        deltaY: 0,
        duration: 0,
        velocity: 0,
        scale,
      });
    }
  }

  private handleTouchEnd(event: TouchEvent): void {
    if (this.longPressTimer) {
      clearTimeout(this.longPressTimer);
      this.longPressTimer = null;
    }

    if (!this.touchStart || event.changedTouches.length === 0) return;

    const touch = event.changedTouches[0];
    const deltaX = touch.clientX - this.touchStart.x;
    const deltaY = touch.clientY - this.touchStart.y;
    const duration = Date.now() - this.touchStart.time;
    const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
    const velocity = distance / duration;

    const gesture: GestureEvent = {
      type: this.determineGestureType(deltaX, deltaY, distance, duration),
      target: event.target as HTMLElement,
      startX: this.touchStart.x,
      startY: this.touchStart.y,
      endX: touch.clientX,
      endY: touch.clientY,
      deltaX,
      deltaY,
      duration,
      velocity,
    };

    this.emitGesture(gesture);
    this.touchStart = null;
  }

  private handleTouchCancel(): void {
    if (this.longPressTimer) {
      clearTimeout(this.longPressTimer);
      this.longPressTimer = null;
    }

    this.touchStart = null;
  }

  private handleMouseDown(event: MouseEvent): void {
    this.touchStart = {
      x: event.clientX,
      y: event.clientY,
      time: Date.now(),
    };
  }

  private handleMouseMove(_event: MouseEvent): void {
    // Mouse move handling if needed
  }

  private handleMouseUp(event: MouseEvent): void {
    if (!this.touchStart) return;

    const deltaX = event.clientX - this.touchStart.x;
    const deltaY = event.clientY - this.touchStart.y;
    const duration = Date.now() - this.touchStart.time;
    const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
    const velocity = distance / duration;

    const gesture: GestureEvent = {
      type: this.determineGestureType(deltaX, deltaY, distance, duration),
      target: event.target as HTMLElement,
      startX: this.touchStart.x,
      startY: this.touchStart.y,
      endX: event.clientX,
      endY: event.clientY,
      deltaX,
      deltaY,
      duration,
      velocity,
    };

    this.emitGesture(gesture);
    this.touchStart = null;
  }

  private determineGestureType(
    _deltaX: number,
    _deltaY: number,
    distance: number,
    duration: number
  ): GestureType {
    if (distance < 10 && duration < 300) {
      return 'tap';
    }

    if (distance >= this.config.swipeThreshold) {
      return 'swipe';
    }

    return 'pan';
  }

  private getPinchDistance(touches: TouchList): number {
    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;
    return Math.sqrt(dx * dx + dy * dy);
  }

  onGesture(type: GestureType, callback: (event: GestureEvent) => void): () => void {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, []);
    }

    this.listeners.get(type)!.push(callback);

    return () => {
      const callbacks = this.listeners.get(type);
      if (callbacks) {
        const index = callbacks.indexOf(callback);
        if (index > -1) {
          callbacks.splice(index, 1);
        }
      }
    };
  }

  onSwipe(callback: (direction: SwipeDirection) => void): () => void {
    return this.onGesture('swipe', (event) => {
      const direction = this.getSwipeDirection(event.deltaX, event.deltaY);
      callback({
        direction,
        distance: Math.sqrt(event.deltaX * event.deltaX + event.deltaY * event.deltaY),
        velocity: event.velocity,
      });
    });
  }

  onPinch(callback: (scale: number) => void): () => void {
    return this.onGesture('pinch', (event) => {
      if (event.scale !== undefined) {
        callback(event.scale);
      }
    });
  }

  onLongPress(callback: (event: GestureEvent) => void): () => void {
    return this.onGesture('long-press', callback);
  }

  onTap(callback: (event: GestureEvent) => void): () => void {
    return this.onGesture('tap', callback);
  }

  private getSwipeDirection(deltaX: number, deltaY: number): 'left' | 'right' | 'up' | 'down' {
    if (Math.abs(deltaX) > Math.abs(deltaY)) {
      return deltaX > 0 ? 'right' : 'left';
    }
    return deltaY > 0 ? 'down' : 'up';
  }

  private emitGesture(event: GestureEvent): void {
    const callbacks = this.listeners.get(event.type);
    if (callbacks) {
      callbacks.forEach((callback) => callback(event));
    }
  }

  destroy(): void {
    this.element.removeEventListener('touchstart', this.handleTouchStart.bind(this));
    this.element.removeEventListener('touchmove', this.handleTouchMove.bind(this));
    this.element.removeEventListener('touchend', this.handleTouchEnd.bind(this));
    this.element.removeEventListener('touchcancel', this.handleTouchCancel.bind(this));
    this.element.removeEventListener('mousedown', this.handleMouseDown.bind(this));
    this.element.removeEventListener('mousemove', this.handleMouseMove.bind(this));
    this.element.removeEventListener('mouseup', this.handleMouseUp.bind(this));

    if (this.longPressTimer) {
      clearTimeout(this.longPressTimer);
    }

    this.listeners.clear();
  }
}

export const createGestureHandler = (
  element: HTMLElement,
  config?: Partial<GestureConfig>
): GestureHandler => {
  return new GestureHandler(element, config);
};

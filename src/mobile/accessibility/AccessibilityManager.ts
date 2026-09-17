// ============================================================
// PDFWorld Mobile - Accessibility Manager
// ============================================================

import {
  AccessibilityConfig,
  AccessibilityLevel,
  ARIAConfig,
  FocusTrap,
  SkipLink,
} from '../types';

export class AccessibilityManager {
  private config: AccessibilityConfig;
  private focusTrap: FocusTrap | null = null;
  private skipLinks: SkipLink[] = [];
  private listeners: Map<string, () => void> = new Map();

  constructor(config?: Partial<AccessibilityConfig>) {
    this.config = {
      level: 'AA',
      enableKeyboardNavigation: true,
      enableScreenReader: true,
      enableHighContrast: false,
      enableReducedMotion: false,
      enableFocusVisible: true,
      ariaLiveRegion: 'polite',
      ...config,
    };

    this.initialize();
  }

  private initialize(): void {
    if (typeof window === 'undefined') return;

    this.setupKeyboardNavigation();
    this.setupFocusVisible();
    this.setupReducedMotion();
    this.setupHighContrast();
    this.setupScreenReader();
    this.createSkipLinks();
    this.createAriaLiveRegion();
  }

  private setupKeyboardNavigation(): void {
    if (!this.config.enableKeyboardNavigation) return;

    document.addEventListener('keydown', this.handleKeyDown.bind(this));
  }

  private handleKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Tab') {
      this.handleTabKey(event);
    }

    if (event.key === 'Escape') {
      this.handleEscapeKey(event);
    }

    if (event.altKey && event.key === '1') {
      this.focusFirstElement();
    }

    if (event.altKey && event.key === '2') {
      this.focusMainContent();
    }

    if (event.altKey && event.key === '3') {
      this.focusSearch();
    }
  }

  private handleTabKey(event: KeyboardEvent): void {
    if (!this.focusTrap) return;

    const focusableElements = this.getFocusableElements(this.focusTrap.container);
    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];

    if (event.shiftKey) {
      if (document.activeElement === firstElement) {
        event.preventDefault();
        lastElement.focus();
      }
    } else {
      if (document.activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      }
    }
  }

  private handleEscapeKey(_event: KeyboardEvent): void {
    if (this.focusTrap) {
      this.releaseFocusTrap();
    }
  }

  private setupFocusVisible(): void {
    if (!this.config.enableFocusVisible) return;

    const style = document.createElement('style');
    style.textContent = `
      .focus-visible:focus {
        outline: 2px solid var(--color-primary, #3b82f6);
        outline-offset: 2px;
      }
      
      .focus-visible:focus:not(:focus-visible) {
        outline: none;
      }
    `;
    document.head.appendChild(style);
  }

  private setupReducedMotion(): void {
    if (!this.config.enableReducedMotion) return;

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.handleReducedMotionChange(mediaQuery.matches);
    mediaQuery.addEventListener('change', (e) => {
      this.handleReducedMotionChange(e.matches);
    });
  }

  private handleReducedMotionChange(reduced: boolean): void {
    if (reduced) {
      document.documentElement.classList.add('reduced-motion');
      this.config.enableReducedMotion = true;
    } else {
      document.documentElement.classList.remove('reduced-motion');
      this.config.enableReducedMotion = false;
    }
  }

  private setupHighContrast(): void {
    if (!this.config.enableHighContrast) return;

    const mediaQuery = window.matchMedia('(prefers-contrast: high)');
    this.handleHighContrastChange(mediaQuery.matches);
    mediaQuery.addEventListener('change', (e) => {
      this.handleHighContrastChange(e.matches);
    });
  }

  private handleHighContrastChange(highContrast: boolean): void {
    if (highContrast) {
      document.documentElement.classList.add('high-contrast');
      this.config.enableHighContrast = true;
    } else {
      document.documentElement.classList.remove('high-contrast');
      this.config.enableHighContrast = false;
    }
  }

  private setupScreenReader(): void {
    if (!this.config.enableScreenReader) return;

    const style = document.createElement('style');
    style.textContent = `
      .sr-only {
        position: absolute;
        width: 1px;
        height: 1px;
        padding: 0;
        margin: -1px;
        overflow: hidden;
        clip: rect(0, 0, 0, 0);
        white-space: nowrap;
        border: 0;
      }
      
      .sr-only-focusable:focus {
        position: static;
        width: auto;
        height: auto;
        padding: inherit;
        margin: inherit;
        overflow: visible;
        clip: auto;
        white-space: normal;
      }
    `;
    document.head.appendChild(style);
  }

  private createSkipLinks(): void {
    this.skipLinks = [
      { id: 'skip-to-main', label: 'Skip to main content', target: '#main-content' },
      { id: 'skip-to-nav', label: 'Skip to navigation', target: '#main-navigation' },
      { id: 'skip-to-search', label: 'Skip to search', target: '#search' },
    ];

    const container = document.createElement('div');
    container.className = 'skip-links';
    container.setAttribute('role', 'navigation');
    container.setAttribute('aria-label', 'Skip links');

    this.skipLinks.forEach((link) => {
      const anchor = document.createElement('a');
      anchor.href = link.target;
      anchor.className = 'skip-link sr-only sr-only-focusable';
      anchor.textContent = link.label;
      container.appendChild(anchor);
    });

    document.body.insertBefore(container, document.body.firstChild);
  }

  private createAriaLiveRegion(): void {
    const region = document.createElement('div');
    region.id = 'aria-live-region';
    region.setAttribute('role', 'status');
    region.setAttribute('aria-live', this.config.ariaLiveRegion);
    region.setAttribute('aria-atomic', 'true');
    region.className = 'sr-only';
    document.body.appendChild(region);
  }

  announce(message: string, priority?: 'polite' | 'assertive'): void {
    const region = document.getElementById('aria-live-region');
    if (!region) return;

    region.setAttribute('aria-live', priority || this.config.ariaLiveRegion);
    region.textContent = '';

    setTimeout(() => {
      region.textContent = message;
    }, 100);
  }

  setARIAAttribute(element: HTMLElement, config: ARIAConfig): void {
    if (config.role) element.setAttribute('role', config.role);
    if (config.ariaLabel) element.setAttribute('aria-label', config.ariaLabel);
    if (config.ariaLabelledBy) element.setAttribute('aria-labelledby', config.ariaLabelledBy);
    if (config.ariaDescribedBy) element.setAttribute('aria-describedby', config.ariaDescribedBy);
    if (config.ariaHidden !== undefined) element.setAttribute('aria-hidden', String(config.ariaHidden));
    if (config.ariaExpanded !== undefined) element.setAttribute('aria-expanded', String(config.ariaExpanded));
    if (config.ariaSelected !== undefined) element.setAttribute('aria-selected', String(config.ariaSelected));
    if (config.ariaChecked !== undefined) element.setAttribute('aria-checked', String(config.ariaChecked));
    if (config.ariaDisabled !== undefined) element.setAttribute('aria-disabled', String(config.ariaDisabled));
    if (config.ariaRequired !== undefined) element.setAttribute('aria-required', String(config.ariaRequired));
    if (config.ariaInvalid !== undefined) element.setAttribute('aria-invalid', String(config.ariaInvalid));
    if (config.ariaLive) element.setAttribute('aria-live', config.ariaLive);
    if (config.ariaAtomic !== undefined) element.setAttribute('aria-atomic', String(config.ariaAtomic));
    if (config.ariaBusy !== undefined) element.setAttribute('aria-busy', String(config.ariaBusy));
    if (config.ariaControls) element.setAttribute('aria-controls', config.ariaControls);
    if (config.ariaOwns) element.setAttribute('aria-owns', config.ariaOwns);
    if (config.ariaFlowTo) element.setAttribute('aria-flowto', config.ariaFlowTo);
    if (config.ariaPosInSet !== undefined) element.setAttribute('aria-posinset', String(config.ariaPosInSet));
    if (config.ariaSetSize !== undefined) element.setAttribute('aria-setsize', String(config.ariaSetSize));
    if (config.ariaValueNow !== undefined) element.setAttribute('aria-valuenow', String(config.ariaValueNow));
    if (config.ariaValueMin !== undefined) element.setAttribute('aria-valuemin', String(config.ariaValueMin));
    if (config.ariaValueMax !== undefined) element.setAttribute('aria-valuemax', String(config.ariaValueMax));
    if (config.ariaValueText) element.setAttribute('aria-valuetext', config.ariaValueText);
    if (config.ariaOrientation) element.setAttribute('aria-orientation', config.ariaOrientation);
    if (config.ariaMultiselectable !== undefined) element.setAttribute('aria-multiselectable', String(config.ariaMultiselectable));
    if (config.ariaMultiline !== undefined) element.setAttribute('aria-multiline', String(config.ariaMultiline));
    if (config.ariaPlaceholder) element.setAttribute('aria-placeholder', config.ariaPlaceholder);
    if (config.ariaRelevant) element.setAttribute('aria-relevant', config.ariaRelevant);
    if (config.tabIndex !== undefined) element.setAttribute('tabindex', String(config.tabIndex));
  }

  applyARIAToSelector(selector: string, config: ARIAConfig): void {
    const elements = document.querySelectorAll(selector);
    elements.forEach((element) => {
      this.setARIAAttribute(element as HTMLElement, config);
    });
  }

  createFocusTrap(container: HTMLElement, restoreFocus?: HTMLElement): FocusTrap {
    const focusableElements = this.getFocusableElements(container);

    this.focusTrap = {
      container,
      firstFocusable: focusableElements[0],
      lastFocusable: focusableElements[focusableElements.length - 1],
      restoreFocus,
    };

    if (focusableElements.length > 0) {
      focusableElements[0].focus();
    }

    return this.focusTrap;
  }

  releaseFocusTrap(): void {
    if (this.focusTrap?.restoreFocus) {
      this.focusTrap.restoreFocus.focus();
    }

    this.focusTrap = null;
  }

  private getFocusableElements(container: HTMLElement): HTMLElement[] {
    const selector = [
      'a[href]',
      'button:not([disabled])',
      'input:not([disabled])',
      'select:not([disabled])',
      'textarea:not([disabled])',
      '[tabindex]:not([tabindex="-1"])',
    ].join(', ');

    return Array.from(container.querySelectorAll(selector)) as HTMLElement[];
  }

  focusFirstElement(): void {
    const focusable = this.getFocusableElements(document.body);
    if (focusable.length > 0) {
      focusable[0].focus();
    }
  }

  focusMainContent(): void {
    const main = document.getElementById('main-content');
    if (main) {
      main.focus();
    }
  }

  focusSearch(): void {
    const search = document.getElementById('search');
    if (search) {
      search.focus();
    }
  }

  getConfig(): AccessibilityConfig {
    return { ...this.config };
  }

  setLevel(level: AccessibilityLevel): void {
    this.config.level = level;
  }

  isHighContrast(): boolean {
    return this.config.enableHighContrast;
  }

  isReducedMotion(): boolean {
    return this.config.enableReducedMotion;
  }

  destroy(): void {
    if (typeof window !== 'undefined') {
      document.removeEventListener('keydown', this.handleKeyDown.bind(this));
    }

    const skipLinks = document.querySelector('.skip-links');
    if (skipLinks) {
      skipLinks.remove();
    }

    const liveRegion = document.getElementById('aria-live-region');
    if (liveRegion) {
      liveRegion.remove();
    }

    this.listeners.clear();
  }
}

export const createAccessibilityManager = (config?: Partial<AccessibilityConfig>): AccessibilityManager => {
  return new AccessibilityManager(config);
};

export const accessibilityManager = createAccessibilityManager();

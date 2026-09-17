// ============================================================
// PDFWorld Mobile - Keyboard Shortcuts Manager
// ============================================================

import { KeyboardShortcut, QuickAction } from '../types';

const STORAGE_KEY = 'pdfworld-shortcuts';

export class KeyboardShortcuts {
  private shortcuts: Map<string, KeyboardShortcut> = new Map();
  private quickActions: QuickAction[] = [];
  private listeners: Map<string, () => void> = new Map();
  private enabled: boolean = true;

  constructor() {
    this.initialize();
  }

  private initialize(): void {
    if (typeof window === 'undefined') return;

    this.loadSavedShortcuts();
    this.registerDefaultShortcuts();
    this.setupEventListeners();
  }

  private loadSavedShortcuts(): void {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const data = JSON.parse(saved);
        this.quickActions = data.quickActions || [];
      } catch {
        // Ignore parse errors
      }
    }
  }

  private saveShortcuts(): void {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        quickActions: this.quickActions,
      })
    );
  }

  private registerDefaultShortcuts(): void {
    this.registerShortcut({
      id: 'convert',
      key: 'c',
      ctrl: true,
      shift: true,
      description: 'Convert document',
      action: () => this.emitEvent('convert'),
      context: 'global',
    });

    this.registerShortcut({
      id: 'save',
      key: 's',
      ctrl: true,
      description: 'Save document',
      action: () => this.emitEvent('save'),
      context: 'global',
    });

    this.registerShortcut({
      id: 'open',
      key: 'o',
      ctrl: true,
      description: 'Open document',
      action: () => this.emitEvent('open'),
      context: 'global',
    });

    this.registerShortcut({
      id: 'print',
      key: 'p',
      ctrl: true,
      description: 'Print document',
      action: () => this.emitEvent('print'),
      context: 'global',
    });

    this.registerShortcut({
      id: 'undo',
      key: 'z',
      ctrl: true,
      description: 'Undo',
      action: () => this.emitEvent('undo'),
      context: 'editor',
    });

    this.registerShortcut({
      id: 'redo',
      key: 'z',
      ctrl: true,
      shift: true,
      description: 'Redo',
      action: () => this.emitEvent('redo'),
      context: 'editor',
    });

    this.registerShortcut({
      id: 'search',
      key: 'f',
      ctrl: true,
      description: 'Search',
      action: () => this.emitEvent('search'),
      context: 'global',
    });

    this.registerShortcut({
      id: 'help',
      key: '?',
      shift: true,
      description: 'Show help',
      action: () => this.emitEvent('help'),
      context: 'global',
    });

    this.registerShortcut({
      id: 'escape',
      key: 'Escape',
      description: 'Close/Cancel',
      action: () => this.emitEvent('escape'),
      context: 'global',
    });
  }

  private setupEventListeners(): void {
    document.addEventListener('keydown', this.handleKeyDown.bind(this));
  }

  private handleKeyDown(event: KeyboardEvent): void {
    if (!this.enabled) return;

    if (this.isInputFocused()) return;

    const shortcut = this.findMatchingShortcut(event);
    if (shortcut) {
      event.preventDefault();
      event.stopPropagation();
      shortcut.action();
    }
  }

  private isInputFocused(): boolean {
    const activeElement = document.activeElement;
    if (!activeElement) return false;

    const tagName = activeElement.tagName.toLowerCase();
    return (
      tagName === 'input' ||
      tagName === 'textarea' ||
      tagName === 'select' ||
      (activeElement as HTMLElement).contentEditable === 'true'
    );
  }

  private findMatchingShortcut(event: KeyboardEvent): KeyboardShortcut | null {
    for (const shortcut of this.shortcuts.values()) {
      if (this.matchesShortcut(event, shortcut)) {
        return shortcut;
      }
    }
    return null;
  }

  private matchesShortcut(event: KeyboardEvent, shortcut: KeyboardShortcut): boolean {
    const keyMatch = event.key.toLowerCase() === shortcut.key.toLowerCase();
    const ctrlMatch = shortcut.ctrl ? event.ctrlKey || event.metaKey : !event.ctrlKey && !event.metaKey;
    const shiftMatch = shortcut.shift ? event.shiftKey : !event.shiftKey;
    const altMatch = shortcut.alt ? event.altKey : !event.altKey;

    return keyMatch && ctrlMatch && shiftMatch && altMatch;
  }

  registerShortcut(shortcut: KeyboardShortcut): void {
    this.shortcuts.set(shortcut.id, shortcut);
  }

  unregisterShortcut(id: string): void {
    this.shortcuts.delete(id);
  }

  getShortcut(id: string): KeyboardShortcut | undefined {
    return this.shortcuts.get(id);
  }

  getAllShortcuts(): KeyboardShortcut[] {
    return Array.from(this.shortcuts.values());
  }

  getShortcutsByContext(context: string): KeyboardShortcut[] {
    return this.getAllShortcuts().filter(
      (s) => s.context === context || s.context === 'global'
    );
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  formatShortcut(shortcut: KeyboardShortcut): string {
    const parts: string[] = [];

    if (shortcut.ctrl) parts.push('Ctrl');
    if (shortcut.shift) parts.push('Shift');
    if (shortcut.alt) parts.push('Alt');
    if (shortcut.meta) parts.push('Cmd');

    parts.push(shortcut.key.toUpperCase());

    return parts.join(' + ');
  }

  registerQuickAction(action: QuickAction): void {
    this.quickActions.push(action);
    this.saveShortcuts();
  }

  unregisterQuickAction(id: string): void {
    this.quickActions = this.quickActions.filter((a) => a.id !== id);
    this.saveShortcuts();
  }

  getQuickActions(): QuickAction[] {
    return [...this.quickActions];
  }

  getQuickActionsByCategory(category: string): QuickAction[] {
    return this.quickActions.filter((a) => a.category === category);
  }

  executeQuickAction(id: string): boolean {
    const action = this.quickActions.find((a) => a.id === id);
    if (action) {
      action.action();
      return true;
    }
    return false;
  }

  showShortcutHelp(): void {
    const shortcuts = this.getAllShortcuts();
    const helpText = shortcuts
      .map((s) => `${this.formatShortcut(s)}: ${s.description}`)
      .join('\n');

    console.log('Keyboard Shortcuts:\n' + helpText);
    this.emitEvent('help-shown');
  }

  onShortcut(event: string, callback: () => void): () => void {
    this.listeners.set(event, callback);
    return () => {
      this.listeners.delete(event);
    };
  }

  private emitEvent(event: string): void {
    const listener = this.listeners.get(event);
    if (listener) {
      listener();
    }
  }

  destroy(): void {
    document.removeEventListener('keydown', this.handleKeyDown.bind(this));
    this.shortcuts.clear();
    this.listeners.clear();
  }
}

export const createKeyboardShortcuts = (): KeyboardShortcuts => {
  return new KeyboardShortcuts();
};

export const keyboardShortcuts = createKeyboardShortcuts();

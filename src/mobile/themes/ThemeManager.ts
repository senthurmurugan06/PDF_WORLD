// ============================================================
// PDFWorld Mobile - Theme Manager
// ============================================================

import { ThemeConfig, ThemeContext, ThemeMode, ColorScheme } from '../types';

const STORAGE_KEY = 'pdfworld-theme';

const DEFAULT_LIGHT_THEME: ThemeConfig = {
  mode: 'light',
  primaryColor: '#3b82f6',
  secondaryColor: '#6366f1',
  accentColor: '#8b5cf6',
  backgroundColor: '#ffffff',
  surfaceColor: '#f8fafc',
  errorColor: '#ef4444',
  warningColor: '#f59e0b',
  successColor: '#22c55e',
  infoColor: '#3b82f6',
  textPrimary: '#0f172a',
  textSecondary: '#64748b',
  borderColor: '#e2e8f0',
  borderRadius: '0.5rem',
  fontFamily: 'Inter, system-ui, sans-serif',
};

const DEFAULT_DARK_THEME: ThemeConfig = {
  mode: 'dark',
  primaryColor: '#60a5fa',
  secondaryColor: '#818cf8',
  accentColor: '#a78bfa',
  backgroundColor: '#0f172a',
  surfaceColor: '#1e293b',
  errorColor: '#f87171',
  warningColor: '#fbbf24',
  successColor: '#4ade80',
  infoColor: '#60a5fa',
  textPrimary: '#f8fafc',
  textSecondary: '#94a3b8',
  borderColor: '#334155',
  borderRadius: '0.5rem',
  fontFamily: 'Inter, system-ui, sans-serif',
};

export class ThemeManager {
  private config: ThemeConfig;
  private mode: ThemeMode;
  private systemPreference: ColorScheme = 'light';
  private listeners: Map<string, () => void> = new Map();

  constructor(config?: Partial<ThemeConfig>, mode: ThemeMode = 'system') {
    this.mode = this.loadMode() || mode;
    this.config = { ...DEFAULT_LIGHT_THEME, ...config };
    this.initialize();
  }

  private initialize(): void {
    if (typeof window === 'undefined') return;

    this.setupSystemPreference();
    this.applyTheme();
    this.loadSavedConfig();
  }

  private setupSystemPreference(): void {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    this.handleSystemPreferenceChange(mediaQuery.matches);
    mediaQuery.addEventListener('change', (e) => {
      this.handleSystemPreferenceChange(e.matches);
    });
  }

  private handleSystemPreferenceChange(isDark: boolean): void {
    this.systemPreference = isDark ? 'dark' : 'light';
    if (this.mode === 'system') {
      this.applyTheme();
    }
    this.notifyListeners('system-preference');
  }

  private calculateResolvedMode(): 'light' | 'dark' {
    if (this.mode === 'system') {
      return this.systemPreference === 'dark' ? 'dark' : 'light';
    }
    return this.mode;
  }

  private applyTheme(): void {
    const resolvedMode = this.getResolvedMode();
    const theme = resolvedMode === 'dark' ? DEFAULT_DARK_THEME : DEFAULT_LIGHT_THEME;

    this.config = { ...theme, ...this.config, mode: resolvedMode };

    const root = document.documentElement;
    root.setAttribute('data-theme', resolvedMode);
    root.style.setProperty('--color-primary', this.config.primaryColor);
    root.style.setProperty('--color-secondary', this.config.secondaryColor);
    root.style.setProperty('--color-accent', this.config.accentColor);
    root.style.setProperty('--color-background', this.config.backgroundColor);
    root.style.setProperty('--color-surface', this.config.surfaceColor);
    root.style.setProperty('--color-error', this.config.errorColor);
    root.style.setProperty('--color-warning', this.config.warningColor);
    root.style.setProperty('--color-success', this.config.successColor);
    root.style.setProperty('--color-info', this.config.infoColor);
    root.style.setProperty('--color-text-primary', this.config.textPrimary);
    root.style.setProperty('--color-text-secondary', this.config.textSecondary);
    root.style.setProperty('--color-border', this.config.borderColor);
    root.style.setProperty('--border-radius', this.config.borderRadius);
    root.style.setProperty('--font-family', this.config.fontFamily);
  }

  private loadMode(): ThemeMode | null {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const data = JSON.parse(saved);
        return data.mode;
      } catch {
        return null;
      }
    }
    return null;
  }

  private loadSavedConfig(): void {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const data = JSON.parse(saved);
        this.config = { ...this.config, ...data.config };
        this.applyTheme();
      } catch {
        // Ignore parse errors
      }
    }
  }

  private saveConfig(): void {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        mode: this.mode,
        config: this.config,
      })
    );
  }

  getMode(): ThemeMode {
    return this.mode;
  }

  getResolvedMode(): 'light' | 'dark' {
    return this.calculateResolvedMode();
  }

  getConfig(): ThemeConfig {
    return { ...this.config };
  }

  getContext(): ThemeContext {
    return {
      mode: this.mode,
      resolvedMode: this.getResolvedMode(),
      config: this.config,
      setMode: this.setMode.bind(this),
      toggleMode: this.toggleMode.bind(this),
      systemPreference: this.systemPreference,
    };
  }

  setMode(mode: ThemeMode): void {
    this.mode = mode;
    this.applyTheme();
    this.saveConfig();
    this.notifyListeners('mode-change');
  }

  toggleMode(): void {
    const newMode = this.mode === 'dark' ? 'light' : 'dark';
    this.setMode(newMode);
  }

  updateConfig(config: Partial<ThemeConfig>): void {
    this.config = { ...this.config, ...config };
    this.applyTheme();
    this.saveConfig();
    this.notifyListeners('config-change');
  }

  resetToDefaults(): void {
    const resolvedMode = this.getResolvedMode();
    this.config = resolvedMode === 'dark' ? { ...DEFAULT_DARK_THEME } : { ...DEFAULT_LIGHT_THEME };
    this.applyTheme();
    this.saveConfig();
    this.notifyListeners('reset');
  }

  isDark(): boolean {
    return this.getResolvedMode() === 'dark';
  }

  isLight(): boolean {
    return this.getResolvedMode() === 'light';
  }

  isSystem(): boolean {
    return this.mode === 'system';
  }

  subscribe(event: string, callback: () => void): () => void {
    this.listeners.set(event, callback);
    return () => {
      this.listeners.delete(event);
    };
  }

  private notifyListeners(event: string): void {
    const listener = this.listeners.get(event);
    if (listener) {
      listener();
    }
  }

  destroy(): void {
    this.listeners.clear();
  }
}

export const createThemeManager = (
  config?: Partial<ThemeConfig>,
  mode?: ThemeMode
): ThemeManager => {
  return new ThemeManager(config, mode);
};

export const themeManager = createThemeManager();

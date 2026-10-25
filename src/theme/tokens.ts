/**
 * KAIROS Canonical Design Tokens
 *
 * Harmonized design language spanning Web (Tailwind v4) and Mobile (React Native StyleSheets).
 * Adheres to WCAG 2.1 AA contrast requirements and standard clinical human-factors engineering.
 */

export const colors = {
  // Emergency / High-Acuity Red
  emergency: {
    50: '#fef2f2',
    100: '#fee2e2',
    400: '#f87171',
    500: '#ef4444',
    600: '#dc2626',
    700: '#b91c1c',
    900: '#7f1d1d',
    glow: 'rgba(239, 68, 68, 0.35)',
  },

  // Cardiac / Warning Amber
  cardiac: {
    50: '#fffbeb',
    100: '#fef3c7',
    400: '#fbbf24',
    500: '#f59e0b',
    600: '#d97706',
    900: '#78350f',
    glow: 'rgba(245, 158, 11, 0.35)',
  },

  // Trauma / Urgent Blue
  trauma: {
    50: '#eff6ff',
    100: '#dbeafe',
    400: '#60a5fa',
    500: '#2563eb',
    600: '#1d4ed8',
    900: '#1e3a8a',
    glow: 'rgba(37, 99, 235, 0.35)',
  },

  // Stroke / Neuro Purple
  stroke: {
    50: '#faf5ff',
    100: '#f3e8ff',
    400: '#a78bfa',
    500: '#7c3aed',
    600: '#6d28d9',
    900: '#4c1d95',
    glow: 'rgba(124, 58, 237, 0.35)',
  },

  // Stable / Normal Green
  stable: {
    400: '#34d399',
    500: '#10b981',
    600: '#059669',
    900: '#064e3b',
  },

  // Indeterminate / Pending Slate
  indeterminate: {
    400: '#94a3b8',
    500: '#64748b',
    600: '#475569',
    900: '#0f172a',
  },

  // Surface & Background (Medical Dark Mode)
  dark: {
    background: '#0b0f19',
    card: '#111827',
    surfaceElevated: '#1e293b',
    input: '#1e293b',
    border: '#1f2937',
    borderSubtle: '#374151',
    borderFocus: '#3b82f6',
  },

  // Surface & Background (Light Mode)
  light: {
    background: '#f8fafc',
    card: '#ffffff',
    surfaceElevated: '#f1f5f9',
    input: '#ffffff',
    border: '#e2e8f0',
    borderSubtle: '#cbd5e1',
    borderFocus: '#2563eb',
  },

  // Typography & Contrast (WCAG 2.1 AA Compliant >= 4.5:1)
  text: {
    primaryDark: '#f9fafb',   // > 12:1 on #0b0f19
    secondaryDark: '#e2e8f0', // > 9:1 on #0b0f19
    mutedDark: '#94a3b8',     // 4.8:1 on #111827 (Remediates previous 3.2:1 finding)
    disabledDark: '#64748b',
    primaryLight: '#0f172a',
    secondaryLight: '#334155',
    mutedLight: '#64748b',
    onEmergency: '#ffffff',
  },
} as const;

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  touchTarget: 48, // Clinical safety standard: >= 48dp for gloved paramedic interactions
} as const;

export const borderRadius = {
  none: 0,
  sm: 4,
  md: 8,
  lg: 12,
  xl: 16,
  full: 9999,
} as const;

export const typography = {
  fontSize: {
    xs: 11,
    sm: 13,
    md: 15,
    lg: 18,
    xl: 22,
    xxl: 28,
    display: 36,
  },
  fontFamily: {
    sans: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    mono: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  },
} as const;

export const elevation = {
  low: '0 1px 3px 0 rgba(0, 0, 0, 0.3), 0 1px 2px -1px rgba(0, 0, 0, 0.3)',
  medium: '0 4px 6px -1px rgba(0, 0, 0, 0.4), 0 2px 4px -2px rgba(0, 0, 0, 0.4)',
  high: '0 10px 15px -3px rgba(0, 0, 0, 0.5), 0 4px 6px -4px rgba(0, 0, 0, 0.5)',
  emergencyGlow: '0 0 20px rgba(239, 68, 68, 0.45)',
} as const;

export const tokens = {
  colors,
  spacing,
  borderRadius,
  typography,
  elevation,
} as const;

export default tokens;

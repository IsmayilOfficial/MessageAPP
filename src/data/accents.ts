export type AccentColor = 'lavender' | 'ocean' | 'sage' | 'rose';
export type MessageDensity = 'comfortable' | 'compact';

export interface AccentPreset {
  id: AccentColor;
  label: string;
  swatch: string;
}

export const ACCENT_PRESETS: AccentPreset[] = [
  { id: 'lavender', label: 'Lavender', swatch: '#7165e8' },
  { id: 'ocean', label: 'Ocean', swatch: '#2b7de9' },
  { id: 'sage', label: 'Sage', swatch: '#2d9d78' },
  { id: 'rose', label: 'Rose', swatch: '#e14d7c' },
];

export function isValidAccentColor(value: string | null): value is AccentColor {
  return ACCENT_PRESETS.some((preset) => preset.id === value);
}

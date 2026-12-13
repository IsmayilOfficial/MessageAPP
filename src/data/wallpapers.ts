export type ChatWallpaperId =
  | 'default'
  | 'lavender'
  | 'sage'
  | 'sand'
  | 'sky'
  | 'dots'
  | 'grid'
  | 'diagonal'
  | 'aurora';

export interface ChatWallpaperPreset {
  id: ChatWallpaperId;
  label: string;
  kind: 'color' | 'pattern';
}

export const CHAT_WALLPAPERS: ChatWallpaperPreset[] = [
  { id: 'default', label: 'Default', kind: 'color' },
  { id: 'lavender', label: 'Lavender', kind: 'color' },
  { id: 'sage', label: 'Sage', kind: 'color' },
  { id: 'sand', label: 'Warm Sand', kind: 'color' },
  { id: 'sky', label: 'Mist Blue', kind: 'color' },
  { id: 'dots', label: 'Dot Matrix', kind: 'pattern' },
  { id: 'grid', label: 'Graph Grid', kind: 'pattern' },
  { id: 'diagonal', label: 'Diagonal Weave', kind: 'pattern' },
  { id: 'aurora', label: 'Soft Aurora', kind: 'pattern' },
];

export function isValidWallpaperId(value: string | null): value is ChatWallpaperId {
  return CHAT_WALLPAPERS.some((preset) => preset.id === value);
}

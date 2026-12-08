export type ResolvedTheme = 'light' | 'dark';

/**
 * Price tiers: one blue hue, darker = cheaper in light mode, lighter = cheaper in
 * dark mode (cheapest always has the most contrast against the map). Both ramps
 * pass the ordinal checks (monotone lightness, visible step gaps, end-step contrast).
 */
export const PRICE_TIERS: Record<ResolvedTheme, { fill: string; text: string }[]> = {
  light: [
    { fill: '#0e3d7e', text: '#ffffff' },
    { fill: '#1b64be', text: '#ffffff' },
    { fill: '#257de0', text: '#ffffff' },
    { fill: '#519ced', text: '#0b0b0b' },
    { fill: '#84b9f3', text: '#0b0b0b' },
  ],
  dark: [
    { fill: '#b6d5f8', text: '#0b0b0b' },
    { fill: '#84b9f3', text: '#0b0b0b' },
    { fill: '#519ced', text: '#0b0b0b' },
    { fill: '#257de0', text: '#ffffff' },
    { fill: '#1757ac', text: '#ffffff' },
  ],
};

export const MAP_COLORS: Record<
  ResolvedTheme,
  {
    ocean: string;
    land: string;
    border: string;
    surface: string;
    ink: string;
    inkSecondary: string;
    route: string;
    home: string;
    visited: string;
    visitedLine: string;
    bucket: string;
    space: string;
  }
> = {
  light: {
    ocean: '#dfe8f1',
    land: '#fbfbfa',
    border: '#c9cdd2',
    surface: '#ffffff',
    ink: '#191919',
    inkSecondary: '#666666',
    route: '#191919',
    home: '#191919',
    visited: '#f47230',
    visitedLine: '#c4541b',
    bucket: '#6a4ce2',
    space: '#f6f7f9',
  },
  dark: {
    ocean: '#121a24',
    land: '#262a30',
    border: '#474c54',
    surface: '#191919',
    ink: '#efefef',
    inkSecondary: '#9c9c9c',
    route: '#efefef',
    home: '#efefef',
    visited: '#e76624',
    visitedLine: '#f2a27a',
    bucket: '#9887ef',
    space: '#0b0b0b',
  },
};

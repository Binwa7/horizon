import { useEffect, useState } from 'react';
import type { ResolvedTheme } from '../map/theme';
import { useSettings } from '../store/settings';

const query = () => window.matchMedia('(prefers-color-scheme: dark)');

/** The theme actually in effect, following the OS when set to "system". */
export function useResolvedTheme(): ResolvedTheme {
  const theme = useSettings((s) => s.theme);
  const [systemDark, setSystemDark] = useState(() => query().matches);
  useEffect(() => {
    const q = query();
    const on = () => setSystemDark(q.matches);
    q.addEventListener('change', on);
    return () => q.removeEventListener('change', on);
  }, []);
  return theme === 'system' ? (systemDark ? 'dark' : 'light') : theme;
}

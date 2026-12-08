import { useEffect, useState } from 'react';

export type Route = 'explore' | 'journal' | 'achievements' | 'settings';
const ROUTES: Route[] = ['explore', 'journal', 'achievements', 'settings'];

function parse(): Route {
  const r = window.location.hash.replace(/^#\/?/, '').split('/')[0] as Route;
  return ROUTES.includes(r) ? r : 'explore';
}

export function useHashRoute(): [Route, (r: Route) => void] {
  const [route, setRoute] = useState<Route>(parse);
  useEffect(() => {
    const on = () => setRoute(parse());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return [route, (r) => (window.location.hash = `/${r}`)];
}

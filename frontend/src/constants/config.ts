import { DEMO_MATCH_ID } from '@krikbuzz/shared';

/** Empty in development and behind the bundled Nginx, where the API shares the page's origin. */
const apiOrigin = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') ?? '';

export const API_BASE = `${apiOrigin}/api`;
export const WS_URL = `${(apiOrigin || window.location.origin).replace(/^http/, 'ws')}/ws`;
export const FEATURED_MATCH_ID = DEMO_MATCH_ID;
export const matchPath = (tab = ''): string => `/match/${FEATURED_MATCH_ID}${tab && `/${tab}`}`;

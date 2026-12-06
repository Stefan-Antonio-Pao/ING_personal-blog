export type ControlRouteKey =
  | 'allArchives'
  | 'topics'
  | 'timeline'
  | 'research'
  | 'now'
  | 'library'
  | 'lab'
  | 'contact'
  | 'privacy'
  | 'colophon'
  | 'changelog';

export type ControlRouteIconName =
  | 'search'
  | 'archive'
  | 'topics'
  | 'timeline'
  | 'research'
  | 'now'
  | 'library'
  | 'lab'
  | 'contact'
  | 'privacy'
  | 'colophon'
  | 'changelog';

export type ControlRouteGroup = 'content' | 'site';

export type ControlRoute = {
  key: ControlRouteKey;
  icon: Exclude<ControlRouteIconName, 'search'>;
  path: `/${string}/`;
};

export const controlRouteGroups: Record<ControlRouteGroup, readonly ControlRoute[]> = {
  content: [
    { key: 'allArchives', icon: 'archive', path: '/archive/' },
    { key: 'topics', icon: 'topics', path: '/topics/' },
    { key: 'timeline', icon: 'timeline', path: '/timeline/' },
    { key: 'research', icon: 'research', path: '/research/' },
    { key: 'now', icon: 'now', path: '/now/' },
    { key: 'library', icon: 'library', path: '/library/' },
    { key: 'lab', icon: 'lab', path: '/lab/' },
  ],
  site: [
    { key: 'contact', icon: 'contact', path: '/contact/' },
    { key: 'privacy', icon: 'privacy', path: '/privacy/' },
    { key: 'colophon', icon: 'colophon', path: '/colophon/' },
    { key: 'changelog', icon: 'changelog', path: '/changelog/' },
  ],
};

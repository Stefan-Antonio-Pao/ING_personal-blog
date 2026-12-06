const destinations = {
  archive: 'projects/#archive-overview',
  writing: 'posts/?filter=writing',
  gallery: 'posts/?filter=media',
  contact: 'profile/#contact',
  timeline: 'profile/#timeline',
  now: 'profile/#now',
  privacy: 'profile/#privacy',
  colophon: 'profile/#colophon',
};

export const legacyRoutes = Object.fromEntries(
  ['zh', 'en'].flatMap(language => Object.entries(destinations).map(([oldPath, target]) =>
    [`/${language}/${oldPath}/`, `/${language}/${target}`],
  )),
);

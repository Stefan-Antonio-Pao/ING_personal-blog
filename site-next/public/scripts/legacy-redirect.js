'use strict';

const link = document.querySelector('[data-legacy-target]');
const destination = new URL(link.href);
const source = new URL(location.href);
const routeParameters = new Set(destination.searchParams.keys());
for (const [key, value] of source.searchParams) {
  if (!routeParameters.has(key)) destination.searchParams.append(key, value);
}
if (source.hash) destination.hash = source.hash;
location.replace(destination);

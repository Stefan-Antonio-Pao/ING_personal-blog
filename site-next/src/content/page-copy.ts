import pageCopy from './page-copy.json';
import pageCopyGroups from './page-copy-groups.json';
import { languages, type Lang } from './model';

type CopyKey = keyof typeof pageCopy.zh;
const keys = Object.values(pageCopyGroups).flat() as CopyKey[];
const placeholders = {
  'nav.homeLabel': '{name}',
  'projects.countSingular': '{count}',
  'projects.countPlural': '{count}',
  'posts.countSingular': '{count}',
  'posts.countPlural': '{count}',
} satisfies Partial<Record<CopyKey, string>>;

for (const language of languages) {
  const copy = pageCopy[language];
  for (const key of keys) {
    if (typeof copy?.[key] !== 'string' || !copy[key].trim()) {
      throw new Error(`Missing page copy: ${language}/${key}`);
    }
  }
  if (Object.keys(copy).length !== keys.length) throw new Error(`Unexpected page copy keys: ${language}`);
  for (const [key, placeholder] of Object.entries(placeholders)) {
    if (!copy[key as keyof typeof placeholders].includes(placeholder)) {
      throw new Error(`Page copy ${language}/${key} needs ${placeholder}`);
    }
  }
}

export function copyFor(language: Lang) {
  return (key: CopyKey) => pageCopy[language][key];
}

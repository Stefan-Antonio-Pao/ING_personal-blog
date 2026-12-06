import { isPublicAsset, languages, slugPattern, type Lang, type Project } from './model';
import { notes } from './notes';
import pageCopy from './page-copy.json';
import { defaultPageLayout, normalizePageLayout, pageLayoutIssue, pageLayoutPublicationIssue, type StoredPageLayout } from './page-layout.mjs';
import { defaultProjectOptions, projectOptionListIssue, type ProjectOptions } from './project-option-defaults.mjs';
import { projectRecords } from './projects';

export { languages, notes };
export type { Image, Lang, Note, Project, Section } from './model';

const overlays = import.meta.glob<Record<Lang, Project[]>>('./studio-projects.json', { eager: true, import: 'default' });
const records = overlays['./studio-projects.json'] ?? projectRecords;
const optionOverlays = import.meta.glob<ProjectOptions>('./studio-project-options.json', { eager: true, import: 'default' });
const projectOptions = optionOverlays['./studio-project-options.json'] ?? defaultProjectOptions(pageCopy);
if (projectOptionListIssue(projectOptions.categories) || projectOptionListIssue(projectOptions.statuses)) {
  throw new Error('Invalid project category or progress options');
}
export const projectCategories = projectOptions.categories;
export const projectStatusLabels = Object.fromEntries(projectOptions.statuses.map(option => [option.id, option]));

function publishedProjects(language: Lang): Project[] {
  return records[language]
    .filter((project) => project.publicationStatus === 'published' && project.disclosure === 'public')
    .sort((left, right) => left.order - right.order);
}

export const projects: Record<Lang, Project[]> = {
  zh: publishedProjects('zh'),
  en: publishedProjects('en'),
};

const layoutOverlays = import.meta.glob<StoredPageLayout>('./studio-page-layout.json', { eager: true, import: 'default' });
const storedLayout = layoutOverlays['./studio-page-layout.json'];
export const pageLayout = storedLayout == null ? defaultPageLayout(pageCopy) : normalizePageLayout(storedLayout);
const pageLayoutError = pageLayoutIssue(pageLayout) ?? pageLayoutPublicationIssue(pageLayout);
if (pageLayoutError) throw new Error(pageLayoutError);
export const visibleProfileModules = pageLayout.profileModules.filter(module => module.visible);

function unique(values: string[]): boolean {
  return values.length === new Set(values).size;
}

export function validateContent(): void {
  const categoryIds = new Set(projectCategories.map(option => option.id));
  for (const language of languages) {
    const entries = projects[language];
    const translations = notes[language];
    if (!unique(entries.map(({ slug }) => slug)) || !unique(entries.map(({ translationKey }) => translationKey))) {
      throw new Error(`Duplicate project slug or translation key in ${language}`);
    }
    if (!unique(translations.map(({ slug }) => slug)) || !unique(translations.map(({ translationKey }) => translationKey))) {
      throw new Error(`Duplicate note slug or translation key in ${language}`);
    }
    const positions = entries.flatMap(({ iconPosition }) => iconPosition ? [iconPosition] : []);
    if (!unique(positions) || !unique(entries.map(({ order }) => String(order)))) {
      throw new Error(`Duplicate project icon or display order in ${language}`);
    }
    for (const entry of entries) {
      const path = `${language}/${entry.slug}`;
      if (entry.language !== language || !slugPattern.test(entry.slug) || !slugPattern.test(entry.translationKey)) {
        throw new Error(`Invalid project entry: ${path}`);
      }
      if (!categoryIds.has(entry.category) || !Object.hasOwn(projectStatusLabels, entry.status)) {
        throw new Error(`Invalid project category or progress: ${path}`);
      }
      if (entry.image && !isPublicAsset(entry.image.src)) throw new Error(`Invalid project image: ${path}`);
      if (entry.icon && !isPublicAsset(entry.icon.src)) throw new Error(`Invalid project icon: ${path}`);
      if (!unique(entry.sections.map(({ id }) => id)) || entry.sections.some(({ id }) => !id || /\s/.test(id))) {
        throw new Error(`Repeated or invalid project section ID: ${path}`);
      }
      for (const link of entry.links) {
        const url = new URL(link.url);
        if (url.protocol !== 'https:' || url.username || url.password) {
          throw new Error(`Invalid public project link: ${path}`);
        }
      }
    }
  }

  const englishProjects = new Map(projects.en.map((project) => [project.translationKey, project]));
  if (projects.zh.length !== projects.en.length) throw new Error('Project translations have different counts');
  for (const project of projects.zh) {
    const other = englishProjects.get(project.translationKey);
    if (!other || other.slug !== project.slug || other.category !== project.category || other.status !== project.status ||
        other.order !== project.order || (other.iconPosition ?? '') !== (project.iconPosition ?? '') ||
        other.years.join(',') !== project.years.join(',') ||
        other.links.map(({ url }) => url).join('\n') !== project.links.map(({ url }) => url).join('\n')) {
      throw new Error(`Project translations do not match: ${project.slug}`);
    }
  }

  const englishNotes = new Map(notes.en.map((note) => [note.translationKey, note]));
  if (notes.zh.length !== notes.en.length) throw new Error('Published note translations have different counts');
  for (const note of notes.zh) {
    const other = englishNotes.get(note.translationKey);
    if (!other || other.slug !== note.slug || other.kind !== note.kind) {
      throw new Error(`Published note translation does not match: ${note.slug}`);
    }
  }
}

validateContent();

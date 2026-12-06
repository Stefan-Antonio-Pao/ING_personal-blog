import type { Lang, Project } from './model';
import projectData from './projects-data.json';

export const projectRecords = projectData as Record<Lang, Project[]>;
export const spriteIconSlugs = new Set(projectRecords.zh.map(({ slug }) => slug));

import YAML from 'yaml';

export type ParsedFrontmatter = {
  data: Record<string, unknown>;
  error: string;
};

export function parseFrontmatter(source: string): ParsedFrontmatter {
  try {
    const document = YAML.parseDocument(source);
    if (document.errors.length > 0) return { data: {}, error: document.errors[0].message };
    const value = document.toJS();
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return { data: {}, error: 'Frontmatter 必须是 YAML mapping。' };
    }
    return { data: value as Record<string, unknown>, error: '' };
  } catch (reason) {
    return { data: {}, error: reason instanceof Error ? reason.message : 'Frontmatter 无法解析。' };
  }
}

export function updateFrontmatter(source: string, key: string, value: unknown, removeWhenEmpty = false): string {
  const document = YAML.parseDocument(source);
  if (document.errors.length > 0) throw new Error(document.errors[0].message);
  if (removeWhenEmpty && (value === '' || value === undefined || value === null)) document.delete(key);
  else document.set(key, value);
  return document.toString({ lineWidth: 0 }).trimEnd();
}

export function isMissing(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value === 'string') return value.trim().length === 0;
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

export function valueForInput(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (Array.isArray(value)) return value.map(String).join(', ');
  if (value === undefined || value === null) return '';
  return String(value);
}

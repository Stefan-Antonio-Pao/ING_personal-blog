import type { Language, TimelineCategory, TimelineData, TimelineEntry, TimelineLocalizedEntry } from './types';

const languageLabels: Record<Language, { code: string; name: string }> = {
  zh: { code: 'ZH', name: '中文坐标' },
  en: { code: 'EN', name: 'English coordinate' },
};

const categories: Array<{ value: TimelineCategory; label: string }> = [
  { value: 'site', label: '网站 · SITE' },
  { value: 'projects', label: '项目 · PROJECTS' },
  { value: 'learning', label: '学习 · LEARNING' },
  { value: 'roles', label: '角色 · ROLES' },
];

function replaceEntry(data: TimelineData, entryIndex: number, next: TimelineEntry): TimelineData {
  return { ...data, entries: data.entries.map((entry, index) => index === entryIndex ? next : entry) };
}

function fieldCount(data: TimelineData) {
  let total = 4;
  let missing = [data.range.start, data.range.end, data.range.zhDisplay, data.range.enDisplay].filter((value) => !value.trim()).length;
  data.entries.forEach((entry) => {
    total += 3;
    if (!entry.id.trim()) missing += 1;
    if (!entry.sortDate.trim()) missing += 1;
    if (!entry.category) missing += 1;
    for (const language of ['zh', 'en'] as const) {
      total += 4;
      const localized = entry[language];
      missing += [localized.period, localized.title, localized.context, localized.description].filter((value) => !value.trim()).length;
    }
  });
  return { total, missing };
}

export function TimelineEditor({ data, relativePath, onChange }: { data: TimelineData; relativePath: string; onChange: (next: TimelineData) => void }) {
  const health = fieldCount(data);

  const updateRange = (field: keyof TimelineData['range'], value: string) => {
    onChange({ ...data, range: { ...data.range, [field]: value } });
  };

  const updateShared = (entryIndex: number, field: 'id' | 'sortDate' | 'category' | 'href', value: string) => {
    const entry = data.entries[entryIndex];
    if (field === 'href' && !value) {
      const { href: _href, ...rest } = entry;
      onChange(replaceEntry(data, entryIndex, rest));
      return;
    }
    onChange(replaceEntry(data, entryIndex, { ...entry, [field]: value } as TimelineEntry));
  };

  const updateLocalized = (entryIndex: number, language: Language, field: keyof TimelineLocalizedEntry, value: string) => {
    const entry = data.entries[entryIndex];
    onChange(replaceEntry(data, entryIndex, { ...entry, [language]: { ...entry[language], [field]: value } }));
  };

  const addEntry = () => {
    const stamp = Date.now().toString(36);
    const blank: TimelineLocalizedEntry = { period: '', title: '', context: '', description: '' };
    onChange({
      ...data,
      entries: [{ id: `coordinate-${stamp}`, sortDate: data.range.end, category: 'projects', zh: { ...blank }, en: { ...blank } }, ...data.entries],
    });
  };

  const deleteEntry = (entryIndex: number) => {
    if (data.entries.length <= 1) return;
    onChange({ ...data, entries: data.entries.filter((_, index) => index !== entryIndex) });
  };

  const moveEntry = (entryIndex: number, direction: -1 | 1) => {
    const target = entryIndex + direction;
    if (target < 0 || target >= data.entries.length) return;
    const entries = [...data.entries];
    [entries[entryIndex], entries[target]] = [entries[target], entries[entryIndex]];
    onChange({ ...data, entries });
  };

  return (
    <section className="now-editor timeline-editor" data-timeline-editor>
      <header className="workspace-header now-editor__header">
        <div><span>TIMELINE COORDINATES · 时轴</span><h1>时间坐标</h1><p>{relativePath}</p></div>
        <div className={`now-health${health.missing === 0 ? ' is-complete' : ''}`}><i /><span>双语字段</span><b>{health.total - health.missing}/{health.total}</b></div>
      </header>

      <div className="now-editor__scroll">
        <section className="now-date-panel timeline-range-panel" data-responsive-glass>
          <label><span>START · 起始月份</span><input type="month" value={data.range.start} onChange={(event) => updateRange('start', event.target.value)} /></label>
          <label><span>END · 结束月份</span><input type="month" value={data.range.end} onChange={(event) => updateRange('end', event.target.value)} /></label>
          <label><span>ZH · 展示跨度</span><input value={data.range.zhDisplay} onChange={(event) => updateRange('zhDisplay', event.target.value)} /></label>
          <label><span>EN · DISPLAY RANGE</span><input value={data.range.enDisplay} onChange={(event) => updateRange('enDisplay', event.target.value)} /></label>
        </section>

        <div className="timeline-editor__head"><div><span>SELECTED COORDINATES</span><b>{data.entries.length} 条双语坐标</b></div><button type="button" onClick={addEntry} disabled={data.entries.length >= 40}><span>＋</span>增加坐标</button></div>

        <div className="now-entry-stack timeline-entry-stack">
          {data.entries.map((entry, entryIndex) => (
            <article className="now-entry-pair timeline-entry-pair" key={entry.id || entryIndex} data-responsive-glass>
              <header>
                <span>COORDINATE {String(entryIndex + 1).padStart(2, '0')}</span>
                <div><button type="button" onClick={() => moveEntry(entryIndex, -1)} disabled={entryIndex === 0} aria-label="上移这条坐标">↑</button><button type="button" onClick={() => moveEntry(entryIndex, 1)} disabled={entryIndex === data.entries.length - 1} aria-label="下移这条坐标">↓</button><button type="button" onClick={() => deleteEntry(entryIndex)} disabled={data.entries.length <= 1} aria-label="删除这条双语坐标">×</button></div>
              </header>
              <div className="timeline-entry-pair__shared">
                <label><span>共享 ID</span><input value={entry.id} onChange={(event) => updateShared(entryIndex, 'id', event.target.value)} /></label>
                <label><span>排序月份</span><input type="month" value={entry.sortDate} onChange={(event) => updateShared(entryIndex, 'sortDate', event.target.value)} /></label>
                <label><span>分类</span><select value={entry.category} onChange={(event) => updateShared(entryIndex, 'category', event.target.value)}>{categories.map((category) => <option value={category.value} key={category.value}>{category.label}</option>)}</select></label>
                <label><span>共享站内路径</span><input value={entry.href || ''} placeholder="/projects/example/" onChange={(event) => updateShared(entryIndex, 'href', event.target.value)} /></label>
              </div>
              <div className="now-entry-pair__languages">
                {(['zh', 'en'] as const).map((language) => {
                  const localized = entry[language];
                  return <fieldset key={language}><legend>{languageLabels[language].code} · {languageLabels[language].name}</legend><label><span>展示时间</span><input value={localized.period} onChange={(event) => updateLocalized(entryIndex, language, 'period', event.target.value)} /></label><label><span>标题</span><input value={localized.title} onChange={(event) => updateLocalized(entryIndex, language, 'title', event.target.value)} /></label><label><span>场景 / 机构</span><input value={localized.context} onChange={(event) => updateLocalized(entryIndex, language, 'context', event.target.value)} /></label><label><span>事实说明</span><textarea rows={4} value={localized.description} onChange={(event) => updateLocalized(entryIndex, language, 'description', event.target.value)} /></label></fieldset>;
                })}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

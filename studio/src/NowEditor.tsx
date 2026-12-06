import type { Language, NowData, NowEntry, NowSection } from './types';

const languageLabels: Record<Language, { code: string; name: string }> = {
  zh: { code: 'ZH', name: '中文信号' },
  en: { code: 'EN', name: 'English signal' },
};

const blankEntry: Record<Language, NowEntry> = {
  zh: { title: '', description: '' },
  en: { title: '', description: '' },
};

function replaceSection(data: NowData, language: Language, sectionIndex: number, next: NowSection): NowData {
  const sections = data[language].sections.map((section, index) => index === sectionIndex ? next : section);
  return { ...data, [language]: { ...data[language], sections } };
}

function fieldCount(data: NowData) {
  let total = 3;
  let missing = data.updatedIso.trim() ? 0 : 1;
  for (const language of ['zh', 'en'] as const) {
    total += 1;
    if (!data[language].updatedDisplay.trim()) missing += 1;
    data[language].sections.forEach((section) => {
      total += 2;
      if (!section.label.trim()) missing += 1;
      if (!section.status.trim()) missing += 1;
      section.entries.forEach((entry) => {
        total += entry.href ? 3 : 2;
        if (!entry.title.trim()) missing += 1;
        if (!entry.description.trim()) missing += 1;
        if (entry.href && !entry.linkLabel?.trim()) missing += 1;
      });
    });
  }
  return { total, missing };
}

export function NowEditor({ data, relativePath, onChange }: { data: NowData; relativePath: string; onChange: (next: NowData) => void }) {
  const health = fieldCount(data);

  const updateLocalized = (language: Language, field: 'updatedDisplay', value: string) => {
    onChange({ ...data, [language]: { ...data[language], [field]: value } });
  };

  const updateSection = (language: Language, sectionIndex: number, field: 'label' | 'status', value: string) => {
    const section = data[language].sections[sectionIndex];
    onChange(replaceSection(data, language, sectionIndex, { ...section, [field]: value }));
  };

  const updateEntry = (language: Language, sectionIndex: number, entryIndex: number, field: 'title' | 'description' | 'linkLabel', value: string) => {
    const section = data[language].sections[sectionIndex];
    const entries = section.entries.map((entry, index) => index === entryIndex ? { ...entry, [field]: value } : entry);
    onChange(replaceSection(data, language, sectionIndex, { ...section, entries }));
  };

  const updateSharedHref = (sectionIndex: number, entryIndex: number, value: string) => {
    let next = data;
    for (const language of ['zh', 'en'] as const) {
      const section = next[language].sections[sectionIndex];
      const entries = section.entries.map((entry, index) => {
        if (index !== entryIndex) return entry;
        if (!value) {
          const { href: _href, linkLabel: _label, ...rest } = entry;
          return rest;
        }
        return { ...entry, href: value };
      });
      next = replaceSection(next, language, sectionIndex, { ...section, entries });
    }
    onChange(next);
  };

  const addEntry = (sectionIndex: number) => {
    let next = data;
    for (const language of ['zh', 'en'] as const) {
      const section = next[language].sections[sectionIndex];
      next = replaceSection(next, language, sectionIndex, { ...section, entries: [...section.entries, { ...blankEntry[language] }] });
    }
    onChange(next);
  };

  const deleteEntry = (sectionIndex: number, entryIndex: number) => {
    if (data.zh.sections[sectionIndex].entries.length <= 1) return;
    let next = data;
    for (const language of ['zh', 'en'] as const) {
      const section = next[language].sections[sectionIndex];
      next = replaceSection(next, language, sectionIndex, { ...section, entries: section.entries.filter((_, index) => index !== entryIndex) });
    }
    onChange(next);
  };

  const moveEntry = (sectionIndex: number, entryIndex: number, direction: -1 | 1) => {
    const target = entryIndex + direction;
    const count = data.zh.sections[sectionIndex].entries.length;
    if (target < 0 || target >= count) return;
    let next = data;
    for (const language of ['zh', 'en'] as const) {
      const section = next[language].sections[sectionIndex];
      const entries = [...section.entries];
      [entries[entryIndex], entries[target]] = [entries[target], entries[entryIndex]];
      next = replaceSection(next, language, sectionIndex, { ...section, entries });
    }
    onChange(next);
  };

  return (
    <section className="now-editor" data-now-editor>
      <header className="workspace-header now-editor__header">
        <div><span>NOW SIGNAL CONSOLE · 此刻</span><h1>近期状态</h1><p>{relativePath}</p></div>
        <div className={`now-health${health.missing === 0 ? ' is-complete' : ''}`}><i /><span>双语字段</span><b>{health.total - health.missing}/{health.total}</b></div>
      </header>

      <div className="now-editor__scroll">
        <section className="now-date-panel" data-responsive-glass>
          <label><span>LAST UPDATE · 机器日期</span><input type="date" value={data.updatedIso} onChange={(event) => onChange({ ...data, updatedIso: event.target.value })} /></label>
          {(['zh', 'en'] as const).map((language) => <label key={language}><span>{languageLabels[language].code} · 展示日期</span><input value={data[language].updatedDisplay} onChange={(event) => updateLocalized(language, 'updatedDisplay', event.target.value)} /></label>)}
        </section>

        {data.zh.sections.map((zhSection, sectionIndex) => {
          const enSection = data.en.sections[sectionIndex];
          return (
            <section className="now-section-editor" key={zhSection.key} data-now-section={zhSection.key}>
              <header><div><span>{zhSection.index}</span><i /><b>{zhSection.key.toUpperCase()}</b></div><small>{zhSection.entries.length} PAIRED SIGNALS</small></header>
              <div className="now-section-editor__languages">
                {(['zh', 'en'] as const).map((language) => {
                  const section = language === 'zh' ? zhSection : enSection;
                  return <fieldset key={language}><legend><i>{languageLabels[language].code}</i>{languageLabels[language].name}</legend><label><span>分组名称</span><input value={section.label} onChange={(event) => updateSection(language, sectionIndex, 'label', event.target.value)} /></label><label><span>当前状态</span><input value={section.status} onChange={(event) => updateSection(language, sectionIndex, 'status', event.target.value)} /></label></fieldset>;
                })}
              </div>

              <div className="now-entry-stack">
                {zhSection.entries.map((zhEntry, entryIndex) => {
                  const enEntry = enSection.entries[entryIndex];
                  return (
                    <article className="now-entry-pair" key={`${zhSection.key}-${entryIndex}`} data-responsive-glass>
                      <header>
                        <span>SIGNAL {String(entryIndex + 1).padStart(2, '0')}</span>
                        <label><span>共享站内路径</span><input value={zhEntry.href || ''} placeholder="/projects/example/" onChange={(event) => updateSharedHref(sectionIndex, entryIndex, event.target.value)} /></label>
                        <div><button type="button" onClick={() => moveEntry(sectionIndex, entryIndex, -1)} disabled={entryIndex === 0} aria-label="上移这组信号">↑</button><button type="button" onClick={() => moveEntry(sectionIndex, entryIndex, 1)} disabled={entryIndex === zhSection.entries.length - 1} aria-label="下移这组信号">↓</button><button type="button" onClick={() => deleteEntry(sectionIndex, entryIndex)} disabled={zhSection.entries.length <= 1} aria-label="删除这组双语信号">×</button></div>
                      </header>
                      <div className="now-entry-pair__languages">
                        {([['zh', zhEntry], ['en', enEntry]] as const).map(([language, entry]) => <fieldset key={language}><legend>{languageLabels[language].code}</legend><label><span>标题</span><input value={entry.title} onChange={(event) => updateEntry(language, sectionIndex, entryIndex, 'title', event.target.value)} /></label><label><span>说明</span><textarea rows={3} value={entry.description} onChange={(event) => updateEntry(language, sectionIndex, entryIndex, 'description', event.target.value)} /></label>{zhEntry.href && <label><span>链接文字</span><input value={entry.linkLabel || ''} onChange={(event) => updateEntry(language, sectionIndex, entryIndex, 'linkLabel', event.target.value)} /></label>}</fieldset>)}
                      </div>
                    </article>
                  );
                })}
              </div>
              <button className="now-add-signal" type="button" onClick={() => addEntry(sectionIndex)} disabled={zhSection.entries.length >= 8}><span>＋</span>增加一组双语信号</button>
            </section>
          );
        })}
      </div>
    </section>
  );
}

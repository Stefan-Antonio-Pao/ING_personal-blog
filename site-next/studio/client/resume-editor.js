const languages = { zh: '中文', en: '英文' };
const modes = { original: '沿用原有 PDF', edited: '编辑简历并生成 PDF', uploaded: '使用上传的 PDF' };
const modeHelp = {
  original: '网站使用原有的 PDF。下方可以查看工作台里的编辑稿。',
  edited: '工作台会用下方内容和选中的肖像生成 PDF。',
  uploaded: '网站使用上传的 PDF。下方可以查看工作台里的编辑稿。',
};
const sections = {
  education: { label: '教育背景', item: '教育经历', fields: [['title', '学校或项目'], ['period', '时间'], ['meta', '学历或补充信息']] },
  projects: { label: '项目经历', item: '项目', fields: [['title', '项目名称'], ['period', '时间'], ['meta', '角色或补充信息']] },
  experience: { label: '其他经历', item: '经历', fields: [['title', '经历名称'], ['period', '时间'], ['meta', '角色或补充信息']] },
  awards: { label: '荣誉与奖项', item: '奖项' },
  skills: { label: '技能', item: '技能分组', fields: [['group', '技能分组'], ['items', '技能内容']] },
};
const both = callback => Object.keys(languages).map(callback);
const canEdit = entry => entry.mode === 'edited';
const pdfSnapshot = entry => JSON.stringify([entry.content, entry.portraitId]);

export function createResumeEditor({ element, stack, button, field, fieldHint, selection, dirty, rerender, uploadPdf, uploadPortraits, renderPdf }) {
  const expanded = new Set(['basics']);
  const previews = new Map();

  function update(focusId) {
    dirty();
    rerender();
    if (focusId) document.getElementById(focusId)?.focus();
  }

  function pdfLink(label, parameters) {
    const anchor = element('a', 'preview-link', label);
    anchor.href = '/api/resume/pdf?' + new URLSearchParams(parameters);
    anchor.download = '';
    return anchor;
  }

  function uploadControl(text, accept, multiple, upload) {
    const label = element('label', 'file-field');
    const input = element('input', 'file-input');
    input.type = 'file';
    input.accept = accept;
    input.multiple = multiple;
    label.append(element('span', '', text), input);
    input.addEventListener('change', () => {
      const files = Array.from(input.files);
      input.value = '';
      if (files.length) upload(files);
    });
    return label;
  }

  function group(key, label, ...children) {
    const details = element('details', 'builder-details resume-group');
    const summary = element('summary', '', label);
    details.id = 'resume-' + key;
    details.open = expanded.has(key);
    summary.addEventListener('click', () => {
      if (details.open) expanded.delete(key);
      else expanded.add(key);
    });
    details.addEventListener('toggle', () => {
      if (!details.isConnected) return;
      if (details.open) expanded.add(key);
      else expanded.delete(key);
    });
    details.append(summary, stack('builder-body', ...children));
    return details;
  }

  function compareFields(resumes, label, read, write, rows) {
    const fields = element('fieldset', 'resume-field-pair');
    fields.append(element('legend', 'field-label', label), stack('resume-pair', ...both(lang =>
      field(languages[lang], read(resumes[lang].content), value => write(resumes[lang].content, value),
        { lang, rows, readOnly: !canEdit(resumes[lang]) }))));
    return fields;
  }

  function recordEditor(entry, lang, key, settings, index) {
    const records = entry.content[key];
    if (index >= records.length) return element('p', 'hint resume-missing', '这一项还没有' + languages[lang] + '内容。');
    const record = records[index];
    const prefix = 'resume-' + key + '-' + lang + '-';
    const editable = canEdit(entry);
    const heading = element('h4', '', languages[lang] + settings.item + ' ' + (index + 1));
    heading.id = prefix + index;
    heading.tabIndex = -1;
    const options = { lang, readOnly: !editable };
    const values = settings.fields ? settings.fields.map(([property, label]) =>
      field(label, record[property], value => { record[property] = value; },
        property === 'period' ? options : { ...options, rows: 2 })) :
      [field('奖项名称', record, value => { records[index] = value; }, { ...options, rows: 2 })];
    const toolbar = stack('builder-bar', heading);
    if (editable) {
      const moves = [[-1, '上移'], [1, '下移']].map(([direction, label]) => {
        const destination = index + direction;
        const move = button(label, () => {
          [records[index], records[destination]] = [records[destination], records[index]];
          update(prefix + destination);
        }, 'subtle');
        move.disabled = destination < 0 || destination >= records.length;
        move.setAttribute('aria-label', label + heading.textContent);
        return move;
      });
      const remove = button('移除', () => {
        records.splice(index, 1);
        update(records.length ? prefix + Math.min(index, records.length - 1) : 'resume-add-' + key + '-' + lang);
      }, 'subtle');
      remove.setAttribute('aria-label', '移除' + heading.textContent);
      toolbar.append(stack('builder-actions', ...moves, remove));
    }
    const item = stack('builder-entry resume-entry', toolbar, ...values);
    if (Array.isArray(record?.details)) item.append(fieldHint(
      field('说明', record.details.join('\n'), value => {
        record.details = value.split('\n').map(line => line.trim()).filter(Boolean);
      }, { ...options, rows: 3 }), '每行一条。'));
    return item;
  }

  function resumeFields(resumes) {
    const basics = group('basics', '基本资料', ...[
      ['name', '姓名'], ['title', '身份或抬头', 2], ['summary', '个人简介', 4],
    ].map(([key, label, rows]) => compareFields(resumes, label, content => content[key],
      (content, value) => { content[key] = value; }, rows)), ...[
        ['email', '公开邮箱'], ['github', 'GitHub 地址'], ['website', '个人网站地址'],
      ].map(([key, label]) => compareFields(resumes, label, content => content.contact[key],
        (content, value) => { content.contact[key] = value; })));

    return [basics, ...Object.entries(sections).map(([key, settings]) => {
      const count = Math.max(...both(lang => resumes[lang].content[key].length));
      const records = Array.from({ length: count }, (_, index) => stack('resume-pair resume-record-pair',
        ...both(lang => recordEditor(resumes[lang], lang, key, settings, index))));
      const addButtons = both(lang => {
        const entry = resumes[lang];
        const slot = stack('resume-add');
        if (!canEdit(entry)) return slot;
        const add = button('添加' + languages[lang] + settings.item, () => {
          const record = key === 'awards' ? '' :
            key === 'skills' ? { group: '', items: '' } : { title: '', period: '', meta: '', details: [] };
          entry.content[key].push(record);
          expanded.add(key);
          update('resume-' + key + '-' + lang + '-' + (entry.content[key].length - 1));
        }, 'outline');
        add.id = 'resume-add-' + key + '-' + lang;
        slot.append(add);
        return slot;
      });
      return group(key, settings.label,
        compareFields(resumes, '栏目标题', content => content.sections[key], (content, value) => { content.sections[key] = value; }),
        ...records, stack('resume-pair', ...addButtons));
    })];
  }

  function portraitLibrary(resumes, portraits) {
    const items = portraits.map((portrait, index) => {
      const image = element('img', '');
      image.src = '/api/resume/portrait?' + new URLSearchParams({ id: portrait.id });
      image.alt = '';
      image.loading = 'lazy';
      const remove = button('移除', () => {
        for (const lang of Object.keys(languages)) {
          if (resumes[lang].portraitId === portrait.id) resumes[lang].portraitId = null;
        }
        portraits.splice(index, 1);
        update('resume-portrait-library');
      }, 'subtle');
      remove.setAttribute('aria-label', '移除肖像 ' + portrait.filename);
      return stack('resume-portrait', image, element('span', '', portrait.filename), remove);
    });
    const heading = element('h4', '', '肖像图库');
    heading.id = 'resume-portrait-library';
    heading.tabIndex = -1;
    const upload = uploadControl('上传肖像', '.jpg,.jpeg,.png,.webp,.avif,image/jpeg,image/png,image/webp,image/avif', true,
      files => uploadPortraits(files, portrait => {
        if (portraits.some(item => item.id === portrait.id)) return false;
        portraits.push(portrait);
        return true;
      }));
    return stack('resume-portraits', stack('builder-bar', heading, upload),
      element('p', 'hint', '可一次选多张图，每张最大 15 MB。生成简历时只使用该语言选中的肖像。'),
      stack('resume-portrait-grid', ...items));
  }

  return function resumeEditor(resumes, portraits) {
    const panel = stack('resume-editor');
    const sourceCards = both(lang => {
      const entry = resumes[lang];
      const heading = element('h4', '', languages[lang] + '简历');
      heading.id = 'resume-settings-' + lang;
      const source = selection('简历来源', modes, entry.mode, mode => {
        entry.mode = mode;
        update('resume-source-' + lang);
      }, false);
      source.querySelector('select').id = 'resume-source-' + lang;

      const portrait = selection('肖像', { '': '不显示肖像', ...Object.fromEntries(portraits.map(item => [item.id, item.filename])) },
        entry.portraitId ?? '', id => {
          entry.portraitId = id || null;
          update('resume-portrait-' + lang);
        }, false);
      const portraitSelect = portrait.querySelector('select');
      portraitSelect.id = 'resume-portrait-' + lang;
      portrait.querySelector('.field-label').id = portraitSelect.id + '-label';
      portraitSelect.setAttribute('aria-labelledby', portraitSelect.id + '-label');
      portraitSelect.disabled = !canEdit(entry);

      const actions = stack('resume-actions', uploadControl(entry.upload ? '替换 PDF' : '上传 PDF', '.pdf,application/pdf', false,
        ([file]) => uploadPdf(file, upload => {
          entry.upload = upload;
          entry.mode = 'uploaded';
        })), pdfLink('下载原有 PDF', { lang }));
      if (entry.upload) actions.append(pdfLink('下载已上传的 PDF', { id: entry.upload.id }));
      const card = stack('resume-source-card', heading, fieldHint(source, modeHelp[entry.mode]), portrait, actions);
      card.setAttribute('role', 'region');
      card.setAttribute('aria-labelledby', heading.id);
      if (entry.upload) card.append(element('p', 'hint resume-filename', entry.upload.filename));
      if (canEdit(entry)) {
        const generate = button('生成' + languages[lang] + ' PDF', () => {
          const snapshot = pdfSnapshot(entry);
          renderPdf(lang, entry.content, entry.portraitId, pdf => previews.set(lang, { ...pdf, snapshot }));
        }, 'outline');
        const previewState = stack('resume-preview-state');
        previewState.id = 'resume-preview-' + lang;
        const preview = previews.get(lang);
        if (preview) {
          const showPreview = () => previewState.replaceChildren(preview.snapshot === pdfSnapshot(entry)
            ? pdfLink('下载预览 PDF', { id: preview.id }) : element('span', 'hint', '有新修改，可重新生成 PDF。'));
          showPreview();
          panel.addEventListener('input', showPreview);
        }
        card.append(stack('resume-actions', generate, previewState));
      }
      return card;
    });

    panel.append(stack('resume-pair', ...sourceCards), portraitLibrary(resumes, portraits),
      element('p', 'hint', '中英文按条目顺序对照。将对应语言的来源设为「编辑简历并生成 PDF」即可修改。'),
      ...resumeFields(resumes));
    return panel;
  };
}

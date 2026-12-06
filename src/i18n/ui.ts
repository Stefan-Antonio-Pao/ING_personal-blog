import nowData from '../data/now.json';

export const languages = ['zh', 'en'] as const;
export type Language = (typeof languages)[number];

type LocalizedCopy = {
  metaTitle: string;
  metaDescription: string;
  subtitle: string;
  statement: string;
  formalIntroduction: string;
  nav: Record<'archive' | 'projects' | 'writing' | 'gallery' | 'profile', string>;
  opening: {
    collection: string;
    loading: string;
    loadingLight: string;
    loadingSpace: string;
    ready: string;
    enter: string;
    profile: string;
    quiet: string;
  };
  controls: {
    menu: string;
    close: string;
    controlTrigger: string;
    controlCenter: string;
    language: string;
    theme: string;
    music: string;
    musicLibrary: string;
    effects: string;
    musicEmpty: string;
    musicPlay: string;
    musicPause: string;
    musicPrevious: string;
    musicNext: string;
    musicVolume: string;
    musicQueue: string;
    musicPlaying: string;
    musicPaused: string;
    musicResume: string;
    musicUnavailable: string;
    night: string;
    day: string;
    system: string;
    auto: string;
    rich: string;
    quiet: string;
    spaces: string;
    contentSpaces: string;
    siteSpaces: string;
    search: string;
    allArchives: string;
    topics: string;
    research: string;
    now: string;
    timeline: string;
    library: string;
    lab: string;
    contact: string;
    privacy: string;
    colophon: string;
    changelog: string;
  };
  home: {
    index: string;
    chapter: string;
    lead: string;
    directionLabel: string;
    directions: string[];
    signatureLabel: string;
    signatureTitle: string;
    signatureKind: string;
    signatureDescription: string;
    signatureLink: string;
    impactLabel: string;
    impactTitle: string;
    impactDescription: string;
    impactProjects: Array<{ title: string; note: string }>;
    writingLabel: string;
    writingTitle: string;
    writingDescription: string;
    poem: string;
    poemNote: string;
    nowLabel: string;
    nowTitle: string;
    nowItems: Array<{ key: string; value: string }>;
    closing: string;
    contact: string;
  };
  rooms: Record<string, { eyebrow: string; title: string; description: string }>;
  common: {
    returnArchive: string;
    prototypeNote: string;
    explore: string;
  };
};

export const copy: Record<Language, LocalizedCopy> = {
  zh: {
    metaTitle: 'Stefan Pao｜深夜档案馆',
    metaDescription: '一座收藏技术、人本关怀与创作的深夜档案馆。',
    subtitle: '深夜档案馆',
    statement: '一座收藏技术、人本关怀与创作的深夜档案馆。',
    formalIntroduction: '温州肯恩大学计算机科学专业本科生。',
    nav: {
      archive: '档案',
      projects: '项目',
      writing: '写作',
      gallery: '画廊',
      profile: '关于',
    },
    opening: {
      collection: 'STEFAN PAO · PERSONAL ARCHIVE',
      loading: '档案馆正在显影',
      loadingLight: '正在校准光线',
      loadingSpace: '正在展开空间',
      ready: '准许进入',
      enter: '进入档案馆',
      profile: '查看个人档案',
      quiet: '保持安静',
    },
    controls: {
      menu: '菜单',
      close: '关闭',
      controlTrigger: '控制',
      controlCenter: '控制中心',
      language: '语言',
      theme: '主题',
      music: '音乐',
      musicLibrary: '曲库',
      effects: '视觉效果',
      musicEmpty: '曲库仍在准备中',
      musicPlay: '播放',
      musicPause: '暂停',
      musicPrevious: '上一首',
      musicNext: '下一首',
      musicVolume: '音量',
      musicQueue: '播放队列',
      musicPlaying: '正在播放',
      musicPaused: '已暂停',
      musicResume: '可继续播放',
      musicUnavailable: '当前声音无法播放。',
      night: '深夜',
      day: '晨曦',
      system: '跟随系统',
      auto: '自动',
      rich: '丰富',
      quiet: '宁静',
      spaces: '其他空间',
      contentSpaces: '内容空间',
      siteSpaces: '联系与站点',
      search: '搜索',
      allArchives: '总览',
      topics: '主题',
      research: '研究',
      now: '此刻',
      timeline: '时间轴',
      library: '书架',
      lab: '实验',
      contact: '联系',
      privacy: '隐私',
      colophon: '制作与权利',
      changelog: '演化记录',
    },
    home: {
      index: 'ARCHIVE INDEX · 000',
      chapter: '处于时间与空间交界处的个人档案。',
      lead: '我观察小众而真实的问题，将技术、交互与叙事变成可以被体验的作品，再通过测试、反馈与写作回望它们。',
      directionLabel: 'OBSERVE · MAKE · REFLECT',
      directions: ['社会公益', 'AI 教育', '游戏设计与开发'],
      signatureLabel: '馆藏 001 · 代表作',
      signatureTitle: '被诅咒的画布',
      signatureKind: '叙事游戏 · 交互实验',
      signatureDescription: '一件关于审美、叙事与技术边界的代表作。页面保留被推翻的构想、迭代中的判断，以及体验逐渐收敛的过程。',
      signatureLink: '查看项目档案',
      impactLabel: '馆藏组 02 · 公益与人本项目',
      impactTitle: '让技术靠近那些较少被看见的需要。',
      impactDescription: '这些作品共同关注沟通、学习、陪伴与独立生活。技术只是方法，人如何真实地使用它才是证据。',
      impactProjects: [
        { title: '抑郁症沟通培训', note: '沟通 · 模拟 · 反馈' },
        { title: '儿童购物教学', note: '独立生活 · 情境学习' },
        { title: '光语伴读', note: 'AI 教育 · 阅读陪伴' },
      ],
      writingLabel: '阅览室 · 写作',
      writingTitle: '理性抵达边界后，让文字继续向前。',
      writingDescription: '技术、随笔、诗歌与笔记在这里共享同一条时间线，却拥有不同的光线和呼吸。',
      poem: '星群没有回答，\n只是让遥远的光，\n在抵达时成为此刻。',
      poemNote: '首页题记 · IV',
      nowLabel: '此刻 · 2026',
      nowTitle: '仍在生长的坐标',
      nowItems: nowData.zh.sections.map((section) => ({ key: section.label, value: section.entries[0]?.title || section.status })),
      closing: '群星仍在迁徙，故事将在下一次抵达时续写。',
      contact: '与我联系',
    },
    rooms: {
      projects: { eyebrow: 'PROJECTS · 项目', title: '项目', description: '代表作、公益与人本项目、工程档案，以及仍在形成中的探索。' },
      writing: { eyebrow: 'WRITING · 写作', title: '写作', description: '技术、随笔、诗歌与笔记；让不同密度的思想拥有各自的阅读节奏。' },
      gallery: { eyebrow: 'GALLERY · 画廊', title: '画廊', description: '摄影、手稿、绘画与声音组成的感官档案。' },
      profile: { eyebrow: 'PROFILE · 关于', title: '关于', description: '身份、方向、经历与简历。这里提供一条快速、清晰而可信的认识路径。' },
      research: { eyebrow: 'RESEARCH · 研究', title: '研究', description: '记录研究方向、采用的方法与已经完成的阶段性成果。' },
      now: { eyebrow: 'NOW · 此刻', title: '此刻', description: '近期的学习、开发与阅读，不追求固定频率，只记录真实状态。' },
      timeline: { eyebrow: 'TIMELINE · 时轴', title: '时轴', description: '选择一些曾经改变方向、方法和判断的坐标。' },
      library: { eyebrow: 'LIBRARY · 书架', title: '书架', description: '阅读、收藏与长期回访的思想来源。' },
      lab: { eyebrow: 'LAB · 实验', title: '实验', description: '可玩的原型、交互研究与尚未适合归档的技术尝试。' },
      archive: { eyebrow: 'ALL ARCHIVES · 总览', title: '总览', description: '以时间、类型和关联关系查看全部公开内容。' },
      topics: { eyebrow: 'TOPICS · 主题', title: '主题', description: '以共享主题连接项目、写作、实验与站点记录。' },
      contact: { eyebrow: 'CONTACT · 联系', title: '联系', description: '项目交流、研究与学术、合作、网站反馈或一封朋友来信。' },
      privacy: { eyebrow: 'PRIVACY · 隐私', title: '隐私与数据', description: 'Cookie、本地偏好、匿名统计与私密联系信息。' },
      colophon: { eyebrow: 'COLOPHON · 制作与权利', title: '制作与权利', description: '站点构成、公开资产、字体与开源许可证。' },
      changelog: { eyebrow: 'CHANGELOG · 演化记录', title: '演化记录', description: '网站已经完成的结构、内容与体验变化。' },
    },
    common: {
      returnArchive: '返回档案',
      prototypeNote: 'STEFANPAO.COM · 2026',
      explore: '继续查看',
    },
  },
  en: {
    metaTitle: 'Stefan Pao | The Nocturnal Archive',
    metaDescription: 'A nocturnal archive of technology, care, and creation.',
    subtitle: 'The Nocturnal Archive',
    statement: 'A nocturnal archive of technology, care, and creation.',
    formalIntroduction: 'I am currently an undergraduate student majoring in Computer Science at Wenzhou Kean University.',
    nav: {
      archive: 'Archive',
      projects: 'Projects',
      writing: 'Writing',
      gallery: 'Gallery',
      profile: 'Profile',
    },
    opening: {
      collection: 'STEFAN PAO · PERSONAL ARCHIVE',
      loading: 'Revealing the archive',
      loadingLight: 'Calibrating light',
      loadingSpace: 'Unfolding the space',
      ready: 'Ready to enter',
      enter: 'Enter the Archive',
      profile: 'View Profile',
      quiet: 'Continue in silence',
    },
    controls: {
      menu: 'Menu',
      close: 'Close',
      controlTrigger: 'Control',
      controlCenter: 'Control Center',
      language: 'Language',
      theme: 'Theme',
      music: 'Music',
      musicLibrary: 'Music Library',
      effects: 'Visual Effects',
      musicEmpty: 'The music library is still being curated.',
      musicPlay: 'Play',
      musicPause: 'Pause',
      musicPrevious: 'Previous',
      musicNext: 'Next',
      musicVolume: 'Volume',
      musicQueue: 'Queue',
      musicPlaying: 'Playing',
      musicPaused: 'Paused',
      musicResume: 'Ready to resume',
      musicUnavailable: 'This audio is currently unavailable.',
      night: 'Nightfall',
      day: 'Daybreak',
      system: 'System',
      auto: 'Auto',
      rich: 'Rich',
      quiet: 'Quiet',
      spaces: 'Other Spaces',
      contentSpaces: 'Content',
      siteSpaces: 'Contact & Site',
      search: 'Search',
      allArchives: 'All Archives',
      topics: 'Topics',
      research: 'Research',
      now: 'Now',
      timeline: 'Timeline',
      library: 'Library',
      lab: 'Lab',
      contact: 'Contact',
      privacy: 'Privacy',
      colophon: 'Colophon',
      changelog: 'Changelog',
    },
    home: {
      index: 'ARCHIVE INDEX · 000',
      chapter: 'A personal archive at the intersection of time and space.',
      lead: 'I observe real needs that are often overlooked, turn technology, interaction, and narrative into experiences, then revisit them through testing, feedback, and writing.',
      directionLabel: 'OBSERVE · MAKE · REFLECT',
      directions: ['Social Good', 'AI in Education', 'Game Design & Development'],
      signatureLabel: 'COLLECTION 001 · SIGNATURE WORK',
      signatureTitle: 'The Cursed Canvas',
      signatureKind: 'Narrative Game · Interactive Experiment',
      signatureDescription: 'A signature work exploring the boundaries of aesthetics, narrative, and technology. It preserves discarded directions, evolving decisions, and the gradual convergence of the experience.',
      signatureLink: 'View project record',
      impactLabel: 'COLLECTION 02 · HUMAN-CENTERED IMPACT',
      impactTitle: 'Bringing technology closer to needs that are too often unseen.',
      impactDescription: 'These works explore communication, learning, companionship, and independent living. Technology is the method; how people actually use it is the evidence.',
      impactProjects: [
        { title: 'Depression Communication Training', note: 'Communication · Simulation · Feedback' },
        { title: 'Shopping Instruction for Children', note: 'Independent Living · Situated Learning' },
        { title: 'LumiRead', note: 'AI Education · Reading Companion' },
      ],
      writingLabel: 'READING ROOM · WRITING',
      writingTitle: 'When reason reaches its boundary, let writing continue.',
      writingDescription: 'Technical writing, essays, poetry, and notes share one timeline here, while retaining distinct light and rhythm.',
      poem: 'The constellations did not answer.\nThey only let distant light\nbecome the present upon arrival.',
      poemNote: 'Opening epigraph · IV',
      nowLabel: 'NOW · 2026',
      nowTitle: 'Coordinates still in motion',
      nowItems: nowData.en.sections.map((section) => ({ key: section.label, value: section.entries[0]?.title || section.status })),
      closing: 'The constellations remain in motion. The story continues at the next arrival.',
      contact: 'Contact me',
    },
    rooms: {
      projects: { eyebrow: 'PROJECTS', title: 'Projects', description: 'Signature work, human-centered impact projects, engineering records, and explorations still in motion.' },
      writing: { eyebrow: 'WRITING', title: 'Writing', description: 'Technical writing, essays, poetry, and notes—each with a reading rhythm of its own.' },
      gallery: { eyebrow: 'GALLERY', title: 'Gallery', description: 'A sensory archive of photography, manuscripts, drawings, and sound.' },
      profile: { eyebrow: 'PROFILE', title: 'Profile', description: 'Identity, direction, experience, and résumé—a fast, clear, and credible path to knowing my work.' },
      research: { eyebrow: 'RESEARCH', title: 'Research', description: 'Research directions, methods, and completed milestones.' },
      now: { eyebrow: 'NOW', title: 'Now', description: 'What I am learning, building, and reading—updated when life gives it something honest to say.' },
      timeline: { eyebrow: 'TIMELINE', title: 'Timeline', description: 'Selected coordinates that changed a direction, method, or judgment.' },
      library: { eyebrow: 'LIBRARY', title: 'Library', description: 'Reading, collections, and ideas worth revisiting.' },
      lab: { eyebrow: 'LAB', title: 'Lab', description: 'Playable prototypes, interaction studies, and technical attempts not yet ready for the archive.' },
      archive: { eyebrow: 'ALL ARCHIVES', title: 'All Archives', description: 'Browse every public record by time, type, and relationship.' },
      topics: { eyebrow: 'TOPICS', title: 'Topics', description: 'Shared subjects connecting projects, writing, experiments, and site records.' },
      contact: { eyebrow: 'CONTACT', title: 'Contact', description: 'Project conversation, research and academia, collaboration, site feedback, or a personal message.' },
      privacy: { eyebrow: 'PRIVACY', title: 'Privacy & Data', description: 'Cookies, local preferences, anonymous measurement, and private correspondence.' },
      colophon: { eyebrow: 'COLOPHON', title: 'Colophon & Rights', description: 'Site construction, public assets, typography, and open-source licenses.' },
      changelog: { eyebrow: 'CHANGELOG', title: 'Changelog', description: 'Completed structural, content, and experience changes to the site.' },
    },
    common: {
      returnArchive: 'Return to Archive',
      prototypeNote: 'STEFANPAO.COM · 2026',
      explore: 'Explore',
    },
  },
};

export function isLanguage(value: string | undefined): value is Language {
  return value === 'zh' || value === 'en';
}

export function otherLanguage(language: Language): Language {
  return language === 'zh' ? 'en' : 'zh';
}

import type { Language } from './ui';

type ResearchDirection = {
  index: string;
  title: string;
  question: string;
  focus: string[];
  stage: string;
  evidence: Array<{ label: string; href: string }>;
};

type ResearchCopy = {
  archiveCode: string;
  title: string;
  lead: string;
  questionLabel: string;
  focusLabel: string;
  stageLabel: string;
  evidenceLabel: string;
  directions: ResearchDirection[];
  methodLabel: string;
  methodTitle: string;
  methods: Array<{ verb: string; title: string; description: string }>;
  contactLabel: string;
  contactTitle: string;
  contactDescription: string;
  contactAction: string;
  accessAction: string;
};

export const researchCopy: Record<Language, ResearchCopy> = {
  zh: {
    archiveCode: 'RESEARCH OBSERVATORY · 03',
    title: '研究',
    lead: '我的项目目前集中在社会公益、AI 教育与游戏设计：光语伴读、抑郁症沟通培训、儿童购物教学与《被诅咒的画布》分别记录了这些方向的实践。',
    questionLabel: '当前问题',
    focusLabel: '关注方法',
    stageLabel: '目前阶段',
    evidenceLabel: '相关项目',
    directions: [
      {
        index: '01',
        title: 'AI 教育与特殊教育',
        question: '离线 AI 与交互设计如何支持自闭症儿童的阅读、表达和学习，同时照顾隐私与不同理解节奏？',
        focus: ['离线优先', '阅读陪伴', '个体差异', '隐私'],
        stage: '持续通过教育原型与使用场景梳理问题。',
        evidence: [
          { label: '光语伴读', href: '/projects/lumiread/' },
          { label: '自闭症儿童互动音乐盒', href: '/projects/autism-music-box/' },
          { label: '儿童购物教学', href: '/projects/children-shopping-instruction/' },
        ],
      },
      {
        index: '02',
        title: '社会公益与人本交互',
        question: '交互式工具如何帮助人们练习困难沟通、完成独立生活任务，并在真实流程中减少负担？',
        focus: ['情境模拟', '即时反馈', '独立生活', '真实流程'],
        stage: '已有完成项目和一个面向家庭需求的 MVP。',
        evidence: [
          { label: '抑郁症沟通培训', href: '/projects/depression-communication-training/' },
          { label: '社区医院体检登记系统', href: '/projects/community-clinic-registration/' },
        ],
      },
      {
        index: '03',
        title: '游戏设计与 AI 叙事',
        question: '叙事、空间、状态规则与 AI 角色如何在轻量化游戏中共同推进体验？',
        focus: ['叙事状态', '空间探索', 'AI 角色', '体验迭代'],
        stage: '通过已完成的文字冒险项目持续复盘设计方法。',
        evidence: [
          { label: '被诅咒的画布', href: '/projects/cursed-canvas/' },
        ],
      },
    ],
    methodLabel: 'WORKING METHOD · OBSERVE / MAKE / REFLECT',
    methodTitle: '研究兴趣通过作品接受检验。',
    methods: [
      { verb: 'Observe', title: '观察场景', description: '从具体人群、任务和环境中确认问题，记录约束与实际需要。' },
      { verb: 'Make', title: '形成原型', description: '把技术、交互与叙事组织成可运行、可演示、可测试的版本。' },
      { verb: 'Reflect', title: '测试与回望', description: '结合测试、反馈、日志和被推翻的方案，修正问题与方法。' },
    ],
    contactLabel: 'RESEARCH & ACADEMIC',
    contactTitle: '如果你也在研究这些问题。',
    contactDescription: '欢迎讨论相关项目、研究方法、学术合作或适合进一步阅读的资料。',
    contactAction: '讨论研究与学术',
    accessAction: '申请定向审阅',
  },
  en: {
    archiveCode: 'RESEARCH OBSERVATORY · 03',
    title: 'Research',
    lead: 'My current projects span social good, AI in education, and game design: LumiRead, Depression Communication Training, Shopping Instruction for Children, and The Cursed Canvas document that work in practice.',
    questionLabel: 'Current question',
    focusLabel: 'Methods in focus',
    stageLabel: 'Current stage',
    evidenceLabel: 'Related projects',
    directions: [
      {
        index: '01',
        title: 'AI in education and special education',
        question: 'How can offline AI and interaction design support reading, expression, and learning for autistic children while respecting privacy and different comprehension rhythms?',
        focus: ['Offline-first', 'Reading companion', 'Individual differences', 'Privacy'],
        stage: 'Continuing to examine the question through educational prototypes and use contexts.',
        evidence: [
          { label: 'LumiRead', href: '/projects/lumiread/' },
          { label: 'Interactive Music Box', href: '/projects/autism-music-box/' },
          { label: 'Shopping Instruction for Children', href: '/projects/children-shopping-instruction/' },
        ],
      },
      {
        index: '02',
        title: 'Social good and human-centered interaction',
        question: 'How can interactive tools help people practice difficult communication, complete independent-living tasks, and reduce friction in real workflows?',
        focus: ['Situated simulation', 'Immediate feedback', 'Independent living', 'Real workflows'],
        stage: 'Supported by completed projects and one family-focused MVP.',
        evidence: [
          { label: 'Depression Communication Training', href: '/projects/depression-communication-training/' },
          { label: 'Community Clinic Registration System', href: '/projects/community-clinic-registration/' },
        ],
      },
      {
        index: '03',
        title: 'Game design and AI narrative',
        question: 'How can narrative, space, state rules, and AI characters advance one lightweight game experience?',
        focus: ['Narrative state', 'Spatial exploration', 'AI characters', 'Experience iteration'],
        stage: 'Reviewing design methods through a completed text-adventure project.',
        evidence: [
          { label: 'The Cursed Canvas', href: '/projects/cursed-canvas/' },
        ],
      },
    ],
    methodLabel: 'WORKING METHOD · OBSERVE / MAKE / REFLECT',
    methodTitle: 'Research interests are tested through working projects.',
    methods: [
      { verb: 'Observe', title: 'Observe the context', description: 'Identify the people, tasks, environment, constraints, and practical needs around a question.' },
      { verb: 'Make', title: 'Build a prototype', description: 'Organize technology, interaction, and narrative into a version that can run, demonstrate, and be tested.' },
      { verb: 'Reflect', title: 'Test and revisit', description: 'Use tests, feedback, logs, and discarded directions to revise the question and method.' },
    ],
    contactLabel: 'RESEARCH & ACADEMIC',
    contactTitle: 'If you are exploring these questions too.',
    contactDescription: 'I welcome conversations about related projects, research methods, academic collaboration, or useful reading.',
    contactAction: 'Discuss research and academia',
    accessAction: 'Request a private review',
  },
};

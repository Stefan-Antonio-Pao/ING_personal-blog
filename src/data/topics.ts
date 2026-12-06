export const topicKeys = [
  'social-good',
  'special-education',
  'ai-in-education',
  'game-design',
  'ai-interaction',
  'interaction-design',
  'software-systems',
  'local-first',
  'web-development',
  'privacy-first',
] as const;

export type TopicKey = (typeof topicKeys)[number];
export type TopicLanguage = 'zh' | 'en';
export type TopicDomain = 'care' | 'learning' | 'creation' | 'systems';

export type TopicDefinition = {
  key: TopicKey;
  label: Record<TopicLanguage, string>;
  description: Record<TopicLanguage, string>;
  domain: TopicDomain;
  position: { x: number; y: number };
};

export const topicDefinitions: TopicDefinition[] = [
  {
    key: 'social-good',
    label: { zh: '社会公益', en: 'Social Good' },
    description: {
      zh: '围绕沟通、学习、独立生活和实际工作流程的项目。',
      en: 'Projects grounded in communication, learning, independent living, and real working routines.',
    },
    domain: 'care',
    position: { x: 14, y: 35 },
  },
  {
    key: 'special-education',
    label: { zh: '特殊教育', en: 'Special Education' },
    description: {
      zh: '面向需要结构化支持的儿童与家庭，记录教学情境、交互方法和测试边界。',
      en: 'Learning contexts, interaction methods, and testing boundaries for children and families who need structured support.',
    },
    domain: 'learning',
    position: { x: 30, y: 18 },
  },
  {
    key: 'ai-in-education',
    label: { zh: 'AI 教育', en: 'AI in Education' },
    description: {
      zh: '将端侧模型、问答和阅读交互用于可理解、可重复的学习过程。',
      en: 'On-device models, questions, and reading interactions applied to understandable, repeatable learning.',
    },
    domain: 'learning',
    position: { x: 50, y: 22 },
  },
  {
    key: 'game-design',
    label: { zh: '游戏设计', en: 'Game Design' },
    description: {
      zh: '叙事空间、任务状态、角色和玩家选择共同构成的体验。',
      en: 'Experiences shaped by narrative spaces, task state, characters, and player choice.',
    },
    domain: 'creation',
    position: { x: 83, y: 22 },
  },
  {
    key: 'ai-interaction',
    label: { zh: 'AI 交互', en: 'AI Interaction' },
    description: {
      zh: '生成式模型进入对话、角色、反馈与陪伴场景时的设计和验证。',
      en: 'Design and validation for generative models used in dialogue, characters, feedback, and companionship.',
    },
    domain: 'creation',
    position: { x: 69, y: 40 },
  },
  {
    key: 'interaction-design',
    label: { zh: '交互设计', en: 'Interaction Design' },
    description: {
      zh: '从具体使用情境出发，组织操作、反馈、动效和叙事节奏。',
      en: 'Actions, feedback, motion, and narrative rhythm organized around a concrete use context.',
    },
    domain: 'creation',
    position: { x: 48, y: 51 },
  },
  {
    key: 'software-systems',
    label: { zh: '软件系统', en: 'Software Systems' },
    description: {
      zh: '数据、状态、持久化、可靠性和端到端验证组成的工程记录。',
      en: 'Engineering records across data, state, persistence, reliability, and end-to-end validation.',
    },
    domain: 'systems',
    position: { x: 73, y: 73 },
  },
  {
    key: 'local-first',
    label: { zh: '本地优先', en: 'Local First' },
    description: {
      zh: '在离线、弱网或私密场景中，把核心能力和数据保留在设备侧。',
      en: 'Keeping core capability and data on the device for offline, weak-network, or private contexts.',
    },
    domain: 'systems',
    position: { x: 48, y: 80 },
  },
  {
    key: 'web-development',
    label: { zh: 'Web 开发', en: 'Web Development' },
    description: {
      zh: '公开网站、内容系统、浏览器交互和构建流程的开发记录。',
      en: 'Public sites, content systems, browser interaction, and build workflows.',
    },
    domain: 'systems',
    position: { x: 24, y: 71 },
  },
  {
    key: 'privacy-first',
    label: { zh: '隐私优先', en: 'Privacy First' },
    description: {
      zh: '只收集运行所需的数据，敏感内容留在本地处理。',
      en: 'Collect only the data needed to run a feature and keep sensitive content on the device.',
    },
    domain: 'care',
    position: { x: 15, y: 53 },
  },
];

export const topicByKey = new Map(topicDefinitions.map((topic) => [topic.key, topic]));

export function isTopicKey(value: string): value is TopicKey {
  return topicKeys.includes(value as TopicKey);
}

export function topicHref(language: TopicLanguage, key: TopicKey) {
  return `/${language}/topics/${key}/`;
}

export const publicCopyRules = [
  {
    label: '系统式披露说明',
    pattern: /本页遵循|公开披露|公开边界|披露边界|可信判断|敏感实现|未公开(?:研究|假设|材料)|(?:不|未)(?:向访客)?(?:展示|公开|披露)[^。；\n]{0,48}(?:核心|敏感|研究|实现|方案)|可直接复制的(?:核心)?方案/u,
    example: '此处不公开敏感实现或未公开研究材料',
  },
  {
    label: '面向访客的后台规则说明',
    pattern: /(?:本页|此页|本页面|公开页面)[^。；\n]{0,40}(?:遵循|采用|按照)[^。；\n]{0,32}(?:规则|规范|策略|边界)|(?:内容|材料)[^。；\n]{0,36}(?:出于|由于)[^。；\n]{0,36}(?:保密|隐私|权限)[^。；\n]{0,20}(?:省略|隐藏|不予展示)/u,
    example: '本页面按照内部内容策略展示材料',
  },
  {
    label: '系统式内容筛选说明',
    pattern: /(?:本页|此页|此处|这里|公开页面)[^。；\n]{0,36}(?:仅|只)[^。；\n]{0,16}(?:展示|保留|提供)[^。；\n]{0,36}(?:公开|可核对|非敏感|概览|摘要|证据)/u,
    example: '此处仅展示可以公开的项目概览',
  },
  {
    label: '面向访客的删减理由',
    pattern: /(?:出于|基于|考虑到)[^。；\n]{0,20}(?:保密|研究竞争|防止复制|项目保护)[^。；\n]{0,44}(?:不|未|暂不)(?:予以)?(?:展示|公开|披露|提供)|(?:不|未|暂不)(?:予以)?(?:收录|包含|提供|展示|公开|披露)[^。；\n]{0,36}(?:实现细节|研究假设|核心方案|敏感内容)/u,
    example: '出于项目保护考虑，暂不展示实现细节',
  },
  {
    label: '访客侧保密或缺席声明',
    pattern: /(?:本页|此页|本页面|此处|这里|公开页面|页面内容)?[^。；\n]{0,24}(?:不|未|不会|暂不)(?:予以)?(?:包含|涉及|呈现|展示|公开|披露|提供|收录)[^。；\n]{0,48}(?:敏感|私有|机密|未公开|核心|实现细节|研究假设|内部材料|方案)/u,
    example: '页面内容不会涉及未公开的研究材料',
  },
  {
    label: '中文对比模板',
    pattern: /不是[^。；\n]{0,100}而是|不只是[^。；\n]{0,100}(?:而是|更是)|不仅[^。；\n]{0,100}(?:而且|更是)/u,
    example: '不是展示结果，而是展示过程',
  },
  {
    label: '空泛宣传词',
    pattern: /赋能|重塑|重新定义|深度融合|打造[^。；\n]{0,30}生态/u,
    example: '用技术赋能教育',
  },
  {
    label: '访客可见占位说明',
    pattern: /原型文本|待替换|内容与结构[^。；\n]{0,24}(?:完善|补充)|占位(?:文本|内容)/u,
    example: '原型文本，待替换',
  },
  {
    label: 'English disclosure boilerplate',
    pattern: /public[- ]disclosure|public boundary|disclosure boundary|sensitive implementation|unpublished (?:research|hypotheses|materials)|(?:we )?(?:do not|does not|will not) (?:show|disclose|publish)[^.\n]{0,60}(?:implementation|hypoth|solution|material)|directly reproducible (?:core )?solutions?/iu,
    example: 'We do not disclose sensitive implementation details',
  },
  {
    label: 'Visitor-facing internal policy',
    pattern: /(?:this page|public pages?)[^.\n]{0,48}(?:follows?|uses?|applies?)[^.\n]{0,36}(?:internal|disclosure|content|privacy)[^.\n]{0,24}(?:policy|rules?|boundar(?:y|ies))/iu,
    example: 'This page follows an internal content policy',
  },
  {
    label: 'Visitor-facing content filtering',
    pattern: /(?:this page|this section|here)[^.\n]{0,36}(?:only|solely)[^.\n]{0,18}(?:shows?|keeps?|provides?)[^.\n]{0,36}(?:public|non-sensitive|verifiable|overview|summary|evidence)/iu,
    example: 'This section only shows a public overview',
  },
  {
    label: 'Visitor-facing omission rationale',
    pattern: /(?:for|because of|due to)[^.\n]{0,28}(?:confidentiality|research competition|copying|project protection)[^.\n]{0,52}(?:do not|does not|will not|cannot|omit(?:s|ted)?|withhold(?:s|held)?)[^.\n]{0,24}(?:show|publish|disclose|include|provide)|(?:do not|does not|will not|cannot|omit(?:s|ted)?|withhold(?:s|held)?)[^.\n]{0,30}(?:implementation details?|research hypotheses|core solutions?|sensitive content)/iu,
    example: 'For project protection, this page does not show implementation details',
  },
  {
    label: 'Visitor-facing confidentiality or absence statement',
    pattern: /(?:this page|this section|here|the public site)?[^.\n]{0,30}(?:does not|do not|will not|cannot|omit(?:s|ted)?|exclude(?:s|d)?|withhold(?:s|held)?)[^.\n]{0,42}(?:sensitive|private|confidential|unpublished|implementation details?|research hypotheses|internal materials?|core solutions?)/iu,
    example: 'This page does not include unpublished research materials',
  },
  {
    label: 'English contrast template',
    pattern: /\brather than\b|\bnot just\b|\bnot reduced to\b/iu,
    example: 'rather than a simple page',
  },
  {
    label: 'English promotional boilerplate',
    pattern: /\bempower(?:ing|ed|s)?\b|\bredefine(?:d|s|ing)?\b/iu,
    example: 'empowering learners',
  },
  {
    label: 'English visitor-facing placeholder',
    pattern: /prototype text|to be replaced|placeholder (?:text|content)|content and structure[^.\n]{0,32}(?:evolve|improve)/iu,
    example: 'Prototype text to be replaced',
  },
];

export function findForbiddenPublicCopy(source) {
  const lines = source.split(/\r?\n/u);
  for (let index = 0; index < lines.length; index += 1) {
    for (const rule of publicCopyRules) {
      rule.pattern.lastIndex = 0;
      if (rule.pattern.test(lines[index])) {
        return { line: index + 1, label: rule.label, text: lines[index].trim(), crossLine: false };
      }
    }
  }

  const collapsed = source.replace(/\s+/gu, ' ').trim();
  for (const rule of publicCopyRules) {
    rule.pattern.lastIndex = 0;
    const match = rule.pattern.exec(collapsed);
    if (match) {
      return { line: null, label: rule.label, text: match[0].trim(), crossLine: true };
    }
  }

  return null;
}

for (const rule of publicCopyRules) {
  if (!rule.pattern.test(rule.example)) {
    throw new Error(`Copy rule self-check failed: ${rule.label}`);
  }
}

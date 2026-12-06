function splitInlineLines(node, context) {
  for (const child of node.children) {
    if (child.type !== 'text') {
      if (child.children) splitInlineLines(child, context);
      continue;
    }
    const lines = child.value.split(/\r\n?|\n/);
    if (lines.length === 1) continue;
    const inline = [];
    for (const [index, value] of lines.entries()) {
      if (index) inline.push({ type: 'break' });
      if (value) inline.push({ type: 'text', value });
    }
    context.insertBefore(child, inline);
    context.removeNode(child);
  }
}

export default {
  name: 'preserve-line-breaks',
  paragraph(node, context) {
    if (context.data.astro?.frontmatter?.preserveLineBreaks === true) splitInlineLines(node, context);
  },
};

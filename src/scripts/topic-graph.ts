type TopicEdge = {
  source: string;
  target: string;
  weight: number;
};

type TopicNode = HTMLButtonElement & {
  dataset: DOMStringMap & {
    topicNode: string;
    topicDomain: string;
    topicLabel: string;
    topicDescription: string;
    topicMeta: string;
    topicHref: string;
  };
};

function parseEdges(value: string | undefined): TopicEdge[] {
  if (!value) return [];
  try {
    const edges = JSON.parse(value);
    if (!Array.isArray(edges)) return [];
    return edges.filter((edge): edge is TopicEdge => (
      edge
      && typeof edge.source === 'string'
      && typeof edge.target === 'string'
      && Number.isFinite(edge.weight)
    ));
  } catch {
    return [];
  }
}

export function initTopicAtlases() {
  document.querySelectorAll<HTMLElement>('[data-topics-atlas]').forEach((atlas) => {
    if (atlas.dataset.initialized === 'true') return;
    atlas.dataset.initialized = 'true';

    const viewButtons = [...atlas.querySelectorAll<HTMLButtonElement>('[data-topic-view]')];
    const viewPanels = [...atlas.querySelectorAll<HTMLElement>('[data-topic-view-panel]')];
    const graph = atlas.querySelector<HTMLElement>('[data-topic-graph]');
    const plane = graph?.querySelector<HTMLElement>('[data-graph-plane]');
    const canvas = graph?.querySelector<HTMLCanvasElement>('[data-topic-graph-canvas]');
    const nodes = [...(graph?.querySelectorAll<TopicNode>('[data-topic-node]') ?? [])];
    const summary = graph?.querySelector<HTMLElement>('[data-topic-graph-summary]');
    const summaryDomain = summary?.querySelector<HTMLElement>('[data-graph-summary-domain]');
    const summaryTitle = summary?.querySelector<HTMLElement>('[data-graph-summary-title]');
    const summaryDescription = summary?.querySelector<HTMLElement>('[data-graph-summary-description]');
    const summaryMeta = summary?.querySelector<HTMLElement>('[data-graph-summary-meta]');
    const summaryLink = summary?.querySelector<HTMLAnchorElement>('[data-graph-summary-link]');
    const zoomValue = graph?.querySelector<HTMLElement>('[data-graph-zoom-value]');
    const edges = parseEdges(graph?.dataset.graphEdges);
    const nodeByKey = new Map(nodes.map((node) => [node.dataset.topicNode, node]));
    const graphMedia = window.matchMedia('(min-width: 761px)');
    let activeKey = nodes[0]?.dataset.topicNode ?? '';
    let zoom = 1;

    const setView = (view: string) => {
      const nextView = view === 'graph' && graphMedia.matches ? 'graph' : 'list';
      atlas.dataset.view = nextView;
      viewButtons.forEach((button) => {
        const active = button.dataset.topicView === nextView;
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-pressed', String(active));
      });
      viewPanels.forEach((panel) => {
        panel.hidden = panel.dataset.topicViewPanel !== nextView;
      });
      if (nextView === 'graph') requestAnimationFrame(draw);
    };

    const selectNode = (key: string) => {
      const selected = nodeByKey.get(key);
      if (!selected) return;
      activeKey = key;
      const connected = new Set<string>();
      edges.forEach((edge) => {
        if (edge.source === key) connected.add(edge.target);
        if (edge.target === key) connected.add(edge.source);
      });
      nodes.forEach((node) => {
        const selectedNode = node.dataset.topicNode === key;
        node.classList.toggle('is-active', selectedNode);
        node.classList.toggle('is-connected', connected.has(node.dataset.topicNode));
        node.setAttribute('aria-pressed', String(selectedNode));
      });
      if (summaryDomain) summaryDomain.textContent = selected.dataset.topicDomain;
      if (summaryTitle) summaryTitle.textContent = selected.dataset.topicLabel;
      if (summaryDescription) summaryDescription.textContent = selected.dataset.topicDescription;
      if (summaryMeta) summaryMeta.textContent = selected.dataset.topicMeta;
      if (summaryLink) summaryLink.href = selected.dataset.topicHref;
      graph?.querySelectorAll<HTMLElement>('[data-domain]').forEach((item) => {
        if (item.dataset.domain === selected.dataset.topicDomain && summaryDomain) {
          summaryDomain.textContent = item.textContent?.trim() ?? selected.dataset.topicDomain;
        }
      });
      draw();
    };

    const setZoom = (value: number) => {
      zoom = Math.min(1.25, Math.max(.85, Math.round(value * 100) / 100));
      plane?.style.setProperty('--graph-zoom', String(zoom));
      if (zoomValue) zoomValue.textContent = `${Math.round(zoom * 100)}%`;
    };

    function draw() {
      if (!canvas || !plane || !graph || graph.hidden) return;
      const context = canvas.getContext('2d');
      if (!context) return;
      const width = plane.clientWidth;
      const height = plane.clientHeight;
      if (!width || !height) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);

      const styles = getComputedStyle(graph);
      const quietColor = styles.getPropertyValue('--topic-edge').trim() || 'rgba(184,176,255,.16)';
      const activeColor = styles.getPropertyValue('--topic-edge-active').trim() || 'rgba(198,166,106,.68)';

      edges.forEach((edge, index) => {
        const source = nodeByKey.get(edge.source);
        const target = nodeByKey.get(edge.target);
        if (!source || !target) return;
        const sourceX = source.offsetLeft + source.offsetWidth / 2;
        const sourceY = source.offsetTop + source.offsetHeight / 2;
        const targetX = target.offsetLeft + target.offsetWidth / 2;
        const targetY = target.offsetTop + target.offsetHeight / 2;
        const deltaX = targetX - sourceX;
        const deltaY = targetY - sourceY;
        const distance = Math.max(1, Math.hypot(deltaX, deltaY));
        const curve = Math.min(30, distance * .08) * (index % 2 === 0 ? 1 : -1);
        const controlX = (sourceX + targetX) / 2 - (deltaY / distance) * curve;
        const controlY = (sourceY + targetY) / 2 + (deltaX / distance) * curve;
        const active = edge.source === activeKey || edge.target === activeKey;

        context.beginPath();
        context.moveTo(sourceX, sourceY);
        context.quadraticCurveTo(controlX, controlY, targetX, targetY);
        context.strokeStyle = active ? activeColor : quietColor;
        context.lineWidth = active ? 1.15 + Math.min(edge.weight, 3) * .25 : .55 + Math.min(edge.weight, 3) * .18;
        context.stroke();
      });
    }

    viewButtons.forEach((button) => {
      button.addEventListener('click', () => setView(button.dataset.topicView ?? 'list'));
    });
    nodes.forEach((node, index) => {
      node.addEventListener('click', () => selectNode(node.dataset.topicNode));
      node.addEventListener('focus', () => selectNode(node.dataset.topicNode));
      node.addEventListener('pointerenter', () => selectNode(node.dataset.topicNode));
      node.addEventListener('keydown', (event) => {
        if (!['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'].includes(event.key)) return;
        event.preventDefault();
        const direction = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1;
        nodes[(index + direction + nodes.length) % nodes.length]?.focus();
      });
    });
    graph?.querySelectorAll<HTMLButtonElement>('[data-graph-zoom]').forEach((button) => {
      button.addEventListener('click', () => {
        const action = button.dataset.graphZoom;
        setZoom(action === 'in' ? zoom + .1 : action === 'out' ? zoom - .1 : 1);
      });
    });

    const resizeObserver = new ResizeObserver(draw);
    if (plane) resizeObserver.observe(plane);
    const themeObserver = new MutationObserver(draw);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    graphMedia.addEventListener('change', () => {
      if (!graphMedia.matches) setView('list');
      else draw();
    });
    window.addEventListener('pagehide', () => {
      resizeObserver.disconnect();
      themeObserver.disconnect();
    }, { once: true });

    setZoom(1);
    selectNode(activeKey);
    setView('list');
  });
}

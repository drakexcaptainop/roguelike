export function createTooltip(doc, parent) {
  const tip = doc.createElement('div');
  tip.className = 'hud-tooltip';
  tip.id = 'hud-tooltip';
  tip.hidden = true;
  tip.setAttribute('role', 'tooltip');
  parent?.append(tip);
  let anchor, timer;

  function hide() {
    clearTimeout(timer);
    anchor?.removeAttribute?.('aria-describedby');
    anchor = null;
    tip.hidden = true;
  }
  function position() {
    if (!anchor?.isConnected || tip.hidden) return;
    const rect = anchor.getBoundingClientRect(), box = tip.getBoundingClientRect();
    const { clientWidth: width, clientHeight: height } = doc.documentElement;
    const left = Math.max(8, Math.min(width - box.width - 8, rect.left + (rect.width - box.width) / 2));
    const above = rect.top - box.height - 9;
    const top = above >= 8 ? above : Math.max(8, Math.min(height - box.height - 8, rect.bottom + 9));
    tip.style.left = left + 'px';
    tip.style.top = top + 'px';
  }

  function bind(node, details) {
    let hovered = false, focused = false;
    function open() {
      if (anchor === node) return;
      hide();
      anchor = node;
      timer = setTimeout(() => {
        if (anchor !== node || node.closest?.('[inert], [hidden]')) return hide();
        const { title, meta, description, stats, next } = details();
        const line = (tag, text, className) => {
          const item = doc.createElement(tag);
          item.textContent = text;
          item.className = className;
          return item;
        };
        const contents = [line('strong', title, 'tooltip-title')];
        if (meta) contents.push(line('span', meta, 'tooltip-meta'));
        if (description) contents.push(line('span', description, 'tooltip-description'));
        if (stats?.length) {
          const list = doc.createElement('ul');
          list.append(...stats.map(text => line('li', text, 'tooltip-stat')));
          contents.push(list);
        }
        if (next) contents.push(line('span', next, 'tooltip-next'));
        tip.replaceChildren(...contents);
        tip.hidden = false;
        node.setAttribute('aria-describedby', tip.id);
        position();
      }, 110);
    }
    function close() {
      if (!hovered && !focused && anchor === node) hide();
    }
    node.addEventListener('pointerenter', () => { hovered = true; open(); });
    node.addEventListener('pointerleave', () => { hovered = false; close(); });
    node.addEventListener('focus', () => { focused = true; open(); });
    node.addEventListener('blur', () => { focused = false; close(); });
  }
  doc.defaultView?.addEventListener?.('resize', position);
  doc.addEventListener('scroll', position, true);
  return { bind, hide };
}

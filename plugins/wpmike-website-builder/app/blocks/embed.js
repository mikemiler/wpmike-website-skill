// Content of other providers (newsletter, booking, map, video): only the click on the button loads it, nothing reaches the provider before.
// With data-load="now" on the box it loads when the page opens. The dashboard at "localhost" always waits for the click, so that the box can be edited there.
// Part of the plugin, put here by "website block embed". Never change it: texts and height stand in the box (data-title, data-height).
if (/\/embeds\/[^/]*$/.test(location.pathname)) {
  // The small page with the code of the provider: tells the website around it how high it is
  const tell = () => window.parent.postMessage({ embedHeight: document.body.scrollHeight }, '*');
  Object.assign(document.body.style, { margin: 0, display: 'flow-root', height: 'auto' });
  new ResizeObserver(tell).observe(document.body);
  addEventListener('load', tell);
} else for (const box of document.querySelectorAll('[data-embed]')) {
  const load = (clicked) => {
    const frame = document.createElement('iframe');
    Object.assign(frame, { title: box.dataset.title, allow: 'fullscreen; autoplay; encrypted-media; picture-in-picture; clipboard-write; payment' });
    Object.assign(frame.style, { display: 'block', width: '100%', height: `${+box.dataset.height || 400}px`, border: 0 });
    addEventListener('message', (e) => { if (e.source === frame.contentWindow && e.data?.embedHeight > 0) frame.style.height = `${Math.min(e.data.embedHeight, 5000)}px`; });
    for (const el of box.children) el.style.display = 'none'; // hidden, not removed: the click editor counts elements
    frame.src = `embeds/${box.dataset.embed}.html`;
    box.append(frame);
    if (clicked) frame.focus();
  };
  if (box.dataset.load === 'now' && location.hostname !== 'localhost') load(false);
  else box.querySelector('button').addEventListener('click', () => load(true));
}

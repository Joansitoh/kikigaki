// What each note shows: a button next to play and a panel below with the text.
// It only renders; content.js holds the state.

const SHARED_STYLE = `
  * { box-sizing: border-box; }
  [hidden] { display: none !important; }
  button { font: inherit; color: inherit; border: 0; cursor: pointer; }
  button:focus-visible { outline: 2px solid currentColor; outline-offset: 1px; }
`;

const BUTTON_STYLE = `${SHARED_STYLE}
  :host { flex: none; margin-inline-end: 10px; }
  button { position: relative; display: grid; place-items: center; width: 32px; height: 32px; padding: 0; border-radius: 50%; background: none; transition: background .2s, color .3s; }
  button:hover:enabled { background: color-mix(in srgb, currentColor 14%, transparent); }
  /* Here currentColor is the inherited color: it darkens the green in the light theme. */
  button[aria-expanded="true"] { color: color-mix(in srgb, #21c063 75%, currentColor); }
  button:disabled { cursor: default; }
  svg { grid-area: 1 / 1; fill: none; stroke: currentColor; stroke-linecap: round; }
  .icon { width: 20px; height: 20px; stroke-width: 2; transition: scale .3s; }
  .ring { width: 32px; height: 32px; stroke-width: 2; opacity: 0; color: #21c063; rotate: -90deg; transition: opacity .3s; }
  .ring circle { stroke-dasharray: var(--done, 28) 100; transition: stroke-dasharray .4s; }
  .busy .icon { scale: .75; }
  .busy .ring { opacity: 1; }
  .busy:not(.measured) .ring { animation: turn 1s linear infinite; }
  @keyframes turn { to { rotate: 270deg; } }
  @media (prefers-reduced-motion: reduce) { .busy:not(.measured) .ring { animation-duration: 6s; } .icon { transition: none; } }
`;

const PANEL_STYLE = `${SHARED_STYLE}
  :host { display: block; width: 0; min-width: 100%; font-size: 13px; line-height: 1.45; }
  .fold { height: 0; overflow: hidden; transition: height .45s cubic-bezier(.2, .7, .2, 1), opacity .3s; opacity: 0; }
  .fold.open { opacity: 1; }
  .fold.still, .fold.still * { transition: none !important; animation: none !important; }
  .content { padding: 2px 10px 8px; }
  .text { margin: 0 0 5px; font-size: 14.2px; overflow-wrap: anywhere; user-select: text; }
  .text span { cursor: pointer; border-radius: 4px; transition: background .15s; animation: appear .5s ease-out var(--delay, 0s) both; }
  .text span:hover { background: color-mix(in srgb, currentColor 18%, transparent); }
  @keyframes appear { from { opacity: 0; filter: blur(3px); } }
  .status { margin: 0 0 5px; opacity: .8; }
  progress { display: block; width: 100%; margin-bottom: 5px; accent-color: #21c063; }
  .actions { display: flex; flex-wrap: wrap; gap: 6px; }
  .actions button { padding: 3px 11px; border-radius: 99px; background: color-mix(in srgb, currentColor 9%, transparent); transition: background .2s; }
  .actions button:hover { background: color-mix(in srgb, currentColor 18%, transparent); }
  @media (prefers-reduced-motion: reduce) { .fold { transition: none; } .text span { animation: none; } }
`;

const STAGGER_MS = 40; // between one word and the next
const MAX_STAGGER_MS = 1800; // for a whole chunk: the next one takes about 2 s

function element(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function svg(className, viewBox, tag, attributes) {
  const create = (name) => document.createElementNS("http://www.w3.org/2000/svg", name);
  const root = create("svg");
  root.setAttribute("class", className);
  root.setAttribute("viewBox", viewBox);
  root.setAttribute("aria-hidden", "true");
  const shape = create(tag);
  for (const [name, value] of Object.entries(attributes)) shape.setAttribute(name, value);
  root.append(shape);
  return root;
}

function createHost(tag, style, ...children) {
  const host = element(tag);
  const root = host.attachShadow({ mode: "closed" });
  // Keep WhatsApp from handling these clicks and keys (double click = reply).
  for (const type of ["click", "dblclick", "mousedown", "mouseup", "pointerdown", "keydown", "keyup", "contextmenu"]) {
    root.addEventListener(type, (event) => event.stopPropagation());
  }
  root.append(element("style", { textContent: style }), ...children);
  return host;
}

const clock = (time) => `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, "0")}`;

globalThis.createKikigakiView = ({ onToggle, onAction, onWord, onCopy, onLanguage }) => {
  const main = element("button", { type: "button", onclick: onToggle },
    // A sound wave over two lines of text.
    svg("icon", "0 0 24 24", "path", { d: "M4 7v3M8 4v9M12 6v5M16 3v11M20 7v3M4 18h16M4 22h9" }),
    svg("ring", "0 0 32 32", "circle", { cx: 16, cy: 16, r: 14.5, pathLength: 100 }));
  const text = element("p", { className: "text" });
  const status = element("p", { className: "status", role: "status" });
  const progress = element("progress", { max: 1, ariaLabel: kikigakiStrings.modelDownload });
  const action = element("button", { type: "button", onclick: onAction });
  const copy = element("button", { type: "button", textContent: kikigakiStrings.copy });
  const language = element("button", { type: "button", textContent: kikigakiStrings.changeLanguage, onclick: onLanguage });
  const content = element("div", { className: "content" }, text, status, progress, element("div", { className: "actions" }, action, copy, language));
  const fold = element("div", { className: "fold" }, content);
  const button = createHost("kikigaki-button", BUTTON_STYLE, main);
  const panel = createHost("kikigaki-transcript", PANEL_STYLE, fold);

  // One element per word, to know which one is clicked.
  text.addEventListener("click", ({ target }) => {
    if (target.dataset.time !== undefined) onWord(Number(target.dataset.time));
  });
  copy.addEventListener("click", async () => {
    await onCopy();
    copy.textContent = kikigakiStrings.copied;
    setTimeout(() => { copy.textContent = kikigakiStrings.copy; }, 1500);
  });

  // The height follows the content, so opening, closing and growing animate alike.
  let open = false;
  const fit = () => { fold.style.height = open ? `${content.offsetHeight}px` : "0"; };
  new ResizeObserver(fit).observe(content);

  // Only adds the new words: the ones already there don't animate again.
  function renderWords(words) {
    if (words.length < text.childElementCount) text.replaceChildren();
    const added = words.slice(text.childElementCount);
    const stagger = Math.min(STAGGER_MS, MAX_STAGGER_MS / added.length);
    text.append(...added.flatMap((word, i) => {
      const span = element("span", { textContent: word.text, title: kikigakiStrings.goTo(clock(word.time)) });
      span.dataset.time = word.time;
      span.style.setProperty("--delay", `${Math.round(i * stagger)}ms`);
      return [span, " "];
    }));
    text.hidden = words.length === 0;
  }

  function render(state, { animate = true } = {}) {
    fold.classList.toggle("still", !animate);
    if (!animate) text.replaceChildren();

    main.title = main.ariaLabel = state.label;
    main.disabled = state.busy;
    main.ariaExpanded = String(state.open && !state.busy);
    main.classList.toggle("busy", state.busy);
    main.classList.toggle("measured", state.busy && state.value !== undefined);
    if (state.value === undefined) main.style.removeProperty("--done");
    else main.style.setProperty("--done", Math.round(state.value * 100));

    renderWords(state.words);
    if (status.textContent !== state.status) status.textContent = state.status;
    status.hidden = !state.status;
    progress.hidden = !state.downloading;
    if (state.downloading) progress.value = state.value;
    action.textContent = state.action;
    action.hidden = !state.action;
    copy.hidden = !state.copy;
    language.hidden = !state.language;

    open = state.open;
    fold.classList.toggle("open", open);
    fold.inert = !open;
    fit();
  }

  return { button, panel, render };
};

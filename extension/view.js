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
  .actions .choose[aria-expanded="true"] { background: color-mix(in srgb, currentColor 22%, transparent); }
  .update { margin: 8px 0 0; font-size: 12px; opacity: .8; }
  .update a { color: inherit; }
  .models { min-width: 0; margin: 9px 0 2px; padding: 0; border: 0; }
  .models legend { padding: 0; margin-bottom: 5px; opacity: .8; }
  .model { display: flex; align-items: start; gap: 4px; margin-bottom: 4px; border-radius: 9px; background: color-mix(in srgb, currentColor 6%, transparent); }
  .model:has(input:checked) { background: color-mix(in srgb, #21c063 17%, transparent); }
  .model label { flex: 1; min-width: 0; display: grid; grid-template-columns: auto 1fr; gap: 0 8px; padding: 7px 0 8px 9px; cursor: pointer; }
  .model input { grid-row: span 3; align-self: start; margin: 3px 0 0; accent-color: #21c063; }
  .model b { font-weight: 500; }
  .model small { font-size: 12px; opacity: .8; }
  .flags { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }
  .flag { width: 18px; height: 12px; border-radius: 2px; outline: 1px solid color-mix(in srgb, currentColor 25%, transparent); outline-offset: -1px; }
  .delete { flex: none; display: flex; align-items: center; min-width: 28px; min-height: 28px; margin: 4px; padding: 0 6px; border-radius: 99px; background: none; opacity: .75; }
  .delete:hover, .delete.sure { opacity: 1; background: color-mix(in srgb, #ea0038 30%, transparent); }
  .delete svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
  @media (prefers-reduced-motion: reduce) { .fold { transition: none; } .text span { animation: none; } }
`;

const DOWNLOAD_PAGE = "https://github.com/Joansitoh/kikigaki/releases/latest";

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

const megabytesOf = (bytes) => Math.max(1, Math.round(bytes / 1e6));

// One model to choose: its languages, what it takes and a button to delete it.
function createModelRow({ id, languages }, { onSelect, onDelete }) {
  const { name, note } = kikigakiStrings.models[id];
  const radio = element("input", { type: "radio", name: "model", onchange: () => onSelect(id) });
  const size = element("small");
  const flags = element("span", { className: "flags" }, ...languages.map(createKikigakiFlag));
  const remove = element("button", { type: "button", className: "delete" });
  const row = element("div", { className: "model" },
    element("label", {}, radio, element("b", { textContent: name }), size, flags), remove);

  // Downloading it again takes a while: the first click only asks.
  let stored = 0;
  function ask(sure) {
    remove.classList.toggle("sure", sure);
    remove.title = sure ? "" : kikigakiStrings.deleteModel;
    remove.ariaLabel = sure ? null : `${kikigakiStrings.deleteModel}: ${name}`;
    remove.replaceChildren(sure
      ? kikigakiStrings.confirmDelete(megabytesOf(stored))
      : svg("", "0 0 24 24", "path", { d: "M4 6.5h16M9 6.5v-3h6v3M6 6.5l1 14h10l1-14M10 10.5v6M14 10.5v6" }));
  }
  remove.addEventListener("click", () => {
    if (!remove.classList.contains("sure")) return ask(true);
    ask(false);
    onDelete(id);
  });
  remove.addEventListener("blur", () => ask(false));
  ask(false);

  function render(model, selected) {
    stored = model.stored;
    radio.checked = selected;
    const text = model.downloaded ? kikigakiStrings.modelOnPc(megabytesOf(stored)) : kikigakiStrings.modelSize(megabytesOf(model.bytes));
    size.textContent = note ? `${text}. ${note}` : text;
    remove.hidden = stored === 0;
  }

  return { row, render };
}

globalThis.createKikigakiView = ({ onToggle, onAction, onWord, onCopy, onChoose, onSelect, onDelete }) => {
  const main = element("button", { type: "button", onclick: onToggle },
    // A sound wave over two lines of text.
    svg("icon", "0 0 24 24", "path", { d: "M4 7v3M8 4v9M12 6v5M16 3v11M20 7v3M4 18h16M4 22h9" }),
    svg("ring", "0 0 32 32", "circle", { cx: 16, cy: 16, r: 14.5, pathLength: 100 }));
  const text = element("p", { className: "text" });
  const status = element("p", { className: "status", role: "status" });
  const progress = element("progress", { max: 1, ariaLabel: kikigakiStrings.modelDownload });
  const action = element("button", { type: "button", onclick: onAction });
  const copy = element("button", { type: "button", textContent: kikigakiStrings.copy });
  const choose = element("button", { type: "button", className: "choose", textContent: kikigakiStrings.model, onclick: onChoose });
  const problem = element("p", { className: "status", role: "status" });
  const models = element("fieldset", { className: "models" }, element("legend", { textContent: kikigakiStrings.chooseModel }), problem);
  const version = element("span");
  const update = element("p", { className: "update" }, version, " · ",
    element("a", { href: DOWNLOAD_PAGE, target: "_blank", rel: "noreferrer", textContent: kikigakiStrings.getUpdate }));
  const content = element("div", { className: "content" }, text, status, progress, element("div", { className: "actions" }, action, copy, choose), models, update);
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

  const rows = new Map(); // model id -> row
  function renderModels(library) {
    for (const model of library.models) {
      if (!rows.has(model.id)) {
        rows.set(model.id, createModelRow(model, { onSelect, onDelete }));
        problem.before(rows.get(model.id).row);
      }
      rows.get(model.id).render(model, model.id === library.selected);
    }
    problem.textContent = library.error === "busy" ? kikigakiStrings.modelBusy : "";
    problem.hidden = !problem.textContent;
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
    choose.hidden = state.busy;
    choose.ariaExpanded = String(state.choosing);
    models.hidden = !state.choosing || state.busy;
    if (state.choosing) renderModels(state.library);
    update.hidden = !state.update;
    version.textContent = state.update ? kikigakiStrings.newVersion(state.update) : "";

    open = state.open;
    fold.classList.toggle("open", open);
    fold.inert = !open;
    fit();
  }

  return { button, panel, render };
};

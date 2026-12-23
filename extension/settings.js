// The Kikigaki button in WhatsApp's sidebar and its panel: the language of the
// voice notes, the downloaded models and the new version. It only renders;
// content.js holds the state.

const DOWNLOAD_PAGE = "https://github.com/Joansitoh/kikigaki/releases/latest";

const SETTINGS_STYLE = `${SHARED_STYLE}
  :host { display: block; position: relative; width: 40px; height: 40px; margin: 0 auto; }
  :host(.floating) { position: fixed; z-index: 1000; left: 12px; bottom: 12px; border-radius: 50%; background: var(--WDS-surface-elevated-default, #242626); box-shadow: 0 2px 10px #0006; }
  .open { display: grid; place-items: center; width: 40px; height: 40px; padding: 0; border-radius: 50%; background: none; color: var(--WDS-content-deemphasized, inherit); transition: background .2s; }
  .open:hover, .open[aria-expanded="true"] { background: color-mix(in srgb, currentColor 14%, transparent); }
  .open svg { width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; }
  .dot { position: absolute; top: 5px; right: 5px; width: 9px; height: 9px; border-radius: 50%; background: var(--WDS-accent, #21c063); pointer-events: none; }

  .panel { position-area: right span-top; position-try-fallbacks: right span-bottom, left span-top; inset: auto; margin: 0 0 0 16px; width: 368px; max-height: calc(100vh - 24px); overflow: auto; padding: 16px; border: 1px solid var(--WDS-lines-divider, #8883); border-radius: 16px; font-size: 14px; line-height: 1.4;
    color: var(--WDS-content-default, #fafafa); background: var(--WDS-surface-elevated-default, #242626); box-shadow: 0 8px 30px #0005; transition: opacity .15s, translate .15s; }
  @starting-style { .panel:popover-open { opacity: 0; translate: -6px 0; } }
  @media (prefers-reduced-motion: reduce) { .panel { transition: none; } }
  h2 { margin: 0; font-size: 16px; font-weight: 600; }
  p { margin: 3px 0 12px; font-size: 13px; }
  p, small { color: var(--WDS-content-deemphasized, inherit); }
  fieldset { min-width: 0; margin: 0; padding: 0; border: 0; }
  .model { position: relative; margin-top: 6px; border-radius: 12px; background: color-mix(in srgb, currentColor 5%, transparent); }
  .model:has(input:checked) { background: color-mix(in srgb, #21c063 16%, transparent); }
  .model label { display: grid; grid-template-columns: auto 1fr; gap: 0 10px; padding: 10px 12px; cursor: pointer; }
  .model input { margin: 3px 0 0; accent-color: #21c063; }
  .model b { font-weight: 500; }
  .model label > :not(input) { grid-column: 2; }
  .model small { font-size: 12px; }
  .flags { display: flex; flex-wrap: wrap; gap: 4px; margin: 5px 0 2px; }
  .flag { width: 18px; height: 12px; border-radius: 2px; outline: 1px solid color-mix(in srgb, currentColor 25%, transparent); outline-offset: -1px; }
  .state { display: flex; align-items: center; gap: 8px; min-height: 36px; margin: -4px 8px 0 34px; padding-bottom: 8px; font-size: 12px; }
  .state small { flex: 1; }
  .state button { flex: none; min-height: 28px; padding: 3px 12px; border-radius: 99px; background: color-mix(in srgb, currentColor 10%, transparent); transition: background .2s; }
  .state button:hover { background: color-mix(in srgb, currentColor 20%, transparent); }
  .model:has(input:checked) .get { background: #21c063; color: #0a0a0a; }
  .remove.icon { display: grid; place-items: center; width: 28px; padding: 0; background: none; }
  .remove:hover, .remove.sure { background: color-mix(in srgb, #ea0038 30%, transparent); }
  .remove svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
  progress { flex: 1; min-width: 0; accent-color: #21c063; }
  .problem { margin: 10px 0 0; }
  .update { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin: 14px 0 0; padding-top: 12px; border-top: 1px solid var(--WDS-lines-divider, #8883); color: inherit; }
  .update a { color: inherit; font-weight: 500; }
`;

const megabytesOf = (bytes) => Math.max(1, Math.round(bytes / 1e6));

// One model to choose: its languages, and a button to download or delete it.
function createModelRow({ id, languages }, { onSelect, onDownload, onDelete }) {
  const { name, note } = kikigakiStrings.models[id];
  const radio = element("input", { type: "radio", name: "model", onchange: () => onSelect(id) });
  const label = element("label", {}, radio, element("b", { textContent: name }),
    element("span", { className: "flags" }, ...languages.map(createKikigakiFlag)));
  if (note) label.append(element("small", { textContent: note }));
  const size = element("small");
  const progress = element("progress", { max: 1, ariaLabel: kikigakiStrings.modelDownload });
  const get = element("button", { type: "button", className: "get", textContent: kikigakiStrings.getModel, ariaLabel: `${kikigakiStrings.getModel}: ${name}`, onclick: () => onDownload(id) });
  const remove = element("button", { type: "button", className: "remove" });
  const row = element("div", { className: "model" }, label, element("div", { className: "state" }, size, progress, get, remove));

  // Downloading it again takes a while: the first click only asks.
  let stored = 0;
  function ask(sure) {
    remove.classList.toggle("sure", sure);
    remove.classList.toggle("icon", !sure);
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

  function render(model, selected, download) {
    stored = model.stored;
    radio.checked = selected;
    size.textContent = download ? kikigakiStrings.downloaded(megabytesOf(download.received), megabytesOf(download.total))
      : model.downloaded ? kikigakiStrings.modelOnPc(megabytesOf(stored))
      : kikigakiStrings.modelSize(megabytesOf(model.bytes));
    progress.hidden = !download;
    if (download) progress.value = download.received / download.total;
    get.hidden = model.downloaded || Boolean(download);
    remove.hidden = stored === 0 || Boolean(download);
  }

  return { row, render };
}

globalThis.createKikigakiSettings = ({ onOpen, onSelect, onDownload, onDelete }) => {
  const dot = element("span", { className: "dot", hidden: true });
  const open = element("button", { type: "button", className: "open", title: kikigakiStrings.settings, ariaLabel: kikigakiStrings.settings },
    svg("", "0 0 24 24", "path", { d: "M4 7v3M8 4v9M12 6v5M16 3v11M20 7v3M4 18h16M4 22h9" }));
  const problem = element("p", { className: "problem", role: "status", hidden: true });
  const models = element("fieldset", { ariaLabel: kikigakiStrings.chooseModel });
  const version = element("span");
  const update = element("p", { className: "update", hidden: true }, version,
    element("a", { href: DOWNLOAD_PAGE, target: "_blank", rel: "noreferrer", textContent: kikigakiStrings.getUpdate }));
  const panel = element("div", { className: "panel", popover: "auto", role: "dialog", ariaLabel: kikigakiStrings.settings },
    element("h2", { textContent: kikigakiStrings.chooseModel }), element("p", { textContent: kikigakiStrings.chooseModelHint }), models, problem, update);
  open.popoverTargetElement = panel;
  panel.addEventListener("beforetoggle", ({ newState }) => {
    open.ariaExpanded = String(newState === "open");
    if (newState === "open") onOpen();
  });
  const host = createHost("kikigaki-settings", SETTINGS_STYLE, open, dot, panel);

  const rows = new Map(); // model id -> row
  // library: what the engine tells; downloads: model id -> { received, total }.
  function render(library, downloads, error) {
    for (const model of library?.models ?? []) {
      if (!rows.has(model.id)) {
        rows.set(model.id, createModelRow(model, { onSelect, onDownload, onDelete }));
        models.append(rows.get(model.id).row);
      }
      rows.get(model.id).render(model, model.id === library.selected, downloads.get(model.id));
    }
    problem.textContent = error ? kikigakiStrings.errors[error] ?? kikigakiStrings.errors.engine : "";
    problem.hidden = !error;
    version.textContent = library?.update ? kikigakiStrings.newVersion(library.update) : "";
    update.hidden = !library?.update;
    // Something to do here: get the chosen model, or the new version.
    const chosen = library?.models.find(({ id }) => id === library.selected);
    dot.hidden = !chosen || (chosen.downloaded && !library.update);
  }

  return { host, render, show: () => panel.showPopover({ source: open }) };
};

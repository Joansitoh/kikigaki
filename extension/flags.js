// The flag of each language. Windows has no flag emoji, and Catalan and Basque
// have none anywhere. Simplified to be read at 18 × 12 pixels.
{
  const horizontal = (...colors) => colors.map((color, i) => [color, `M0 ${(12 / colors.length) * i}h18V12H0z`]);
  const vertical = (...colors) => colors.map((color, i) => [color, `M${(18 / colors.length) * i} 0v12H18V0z`]);
  const nordic = (field, cross) => [[field, "M0 0h18v12H0z"], [cross, "M5 0h2.5v12H5zM0 4.75h18v2.5H0z"]];

  // Shapes from back to front: [color, path].
  const FLAGS = {
    bg: horizontal("#fff", "#00966e", "#d62612"),
    ca: [["#fcdd09", "M0 0h18v12H0z"], ["#da121a", "M0 1.33h18v1.33H0zM0 4h18v1.33H0zM0 6.67h18V8H0zM0 9.33h18v1.33H0z"]],
    cs: [...horizontal("#fff", "#d7141a"), ["#11457e", "M0 0l9 6-9 6z"]],
    da: nordic("#c8102e", "#fff"),
    de: horizontal("#000", "#d00", "#ffce00"),
    el: [["#0d5eaf", "M0 0h18v12H0z"], ["#fff", "M0 1.33h18v1.33H0zM0 4h18v1.33H0zM0 6.67h18V8H0zM0 9.33h18v1.33H0z"], ["#0d5eaf", "M0 0h6.67v6.67H0z"], ["#fff", "M2.67 0H4v6.67H2.67zM0 2.67h6.67V4H0z"]],
    en: [["#012169", "M0 0h18v12H0z"], ["#fff", "M0 0h2l16 10.7V12h-2L0 1.3zM18 0v1.3L2 12H0v-1.3L16 0zM7 0h4v12H7zM0 4h18v4H0z"], ["#c8102e", "M8 0h2v12H8zM0 5h18v2H0z"]],
    es: [["#aa151b", "M0 0h18v12H0z"], ["#f1bf00", "M0 3h18v6H0z"]],
    et: horizontal("#0072ce", "#000", "#fff"),
    eu: [["#d52b1e", "M0 0h18v12H0z"], ["#009b48", "M0 0h2l16 10.7V12h-2L0 1.3zM18 0v1.3L2 12H0v-1.3L16 0z"], ["#fff", "M8 0h2v12H8zM0 5h18v2H0z"]],
    fi: nordic("#fff", "#002f6c"),
    fr: vertical("#0055a4", "#fff", "#ef4135"),
    hr: [...horizontal("#e00", "#fff", "#171796"), ["#fff", "M6.5 2.5h5v7h-5z"], ["#e00", "M7 3h2v2H7zM9 5h2v2H9zM7 7h2v2H7z"]],
    hu: horizontal("#cd2a3e", "#fff", "#436f4d"),
    it: vertical("#009246", "#fff", "#ce2b37"),
    lt: horizontal("#fdb913", "#006a44", "#c1272d"),
    lv: [["#9e3039", "M0 0h18v12H0z"], ["#fff", "M0 4.8h18v2.4H0z"]],
    mt: [...vertical("#fff", "#cf142b"), ["#a5a5a5", "M3 1.5h1v3H3zM2 2.5h3v1H2z"]],
    nl: horizontal("#ae1c28", "#fff", "#21468b"),
    pl: horizontal("#fff", "#dc143c"),
    pt: [["#d00", "M0 0h18v12H0z"], ["#060", "M0 0h7.2v12H0z"], ["#ff0", "M7.2 3.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 1 0 0-5.6z"], ["#d00", "M5.9 4.5h2.6v3H5.9z"]],
    ro: vertical("#002b7f", "#fcd116", "#ce1126"),
    ru: horizontal("#fff", "#0039a6", "#d52b1e"),
    sk: [...horizontal("#fff", "#0b4ea2", "#ee1c25"), ["#fff", "M3 2.5h5.5V7q0 2-2.75 3Q3 9 3 7z"], ["#ee1c25", "M3.6 3.1h4.3V7q0 1.5-2.15 2.3Q3.6 8.5 3.6 7z"], ["#fff", "M5.35 3.7h.8v4.6h-.8zM4.35 5h2.8v.8h-2.8z"]],
    sl: [...horizontal("#fff", "#005da4", "#ed1c24"), ["#ed1c24", "M3 1.8h4v3q0 1.5-2 2.2-2-.7-2-2.2z"], ["#005da4", "M3.5 2.3h3v2.5q0 1-1.5 1.6-1.5-.6-1.5-1.6z"], ["#fff", "M3.7 5l1.3-1.8L6.3 5z"]],
    sv: nordic("#006aa7", "#fecc00"),
    uk: horizontal("#0057b7", "#ffd700"),
  };

  const names = new Intl.DisplayNames([navigator.language, "en"], { type: "language" });

  globalThis.createKikigakiFlag = (language) => {
    const create = (tag, attributes, ...children) => {
      const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
      for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
      node.append(...children);
      return node;
    };
    return create("svg", { viewBox: "0 0 18 12", class: "flag", role: "img" },
      create("title", {}, names.of(language)),
      ...FLAGS[language].map(([fill, d]) => create("path", { fill, d })));
  };
}

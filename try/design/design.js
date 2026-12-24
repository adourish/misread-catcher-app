/* The live example of the reading themes: chips for theme, size and spacing, the colours from reading.json (the style
   guide's own values), and the contrast worked out from them as the choice changes. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  function lin(c) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function rgb(h) { return [1, 3, 5].map(function (i) { return parseInt(h.slice(i, i + 2), 16); }); }
  function lum(c) { return 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]); }
  function ratio(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function mix(fg, bg, a) { return fg.map(function (v, i) { return Math.round(v * a + bg[i] * (1 - a)); }); }
  var R, pick = {};
  function chips(box, list, key, labels) {
    list.forEach(function (c) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "sg-chip"; b.textContent = labels(c); b.dataset.key = c.key;
      b.addEventListener("click", function () { pick[key] = c.key; show(); });
      $(box).appendChild(b);
    });
  }
  function theme() {
    var t = R.themes.filter(function (x) { return x.key === pick.theme; })[0];
    if (!t.colours) {   // "Follow the device"
      var dark = matchMedia("(prefers-color-scheme: dark)").matches;
      t = R.themes.filter(function (x) { return x.key === (dark ? t.dark : t.light); })[0];
    }
    return t;
  }
  function show() {
    ["theme", "size", "space"].forEach(function (k) {
      Array.prototype.forEach.call($("c-" + k).children, function (b) { b.setAttribute("aria-pressed", String(b.dataset.key === pick[k])); });
    });
    var t = theme(), c = t.colours, d = $("demo").style;
    var size = R.sizes.choices.filter(function (x) { return x.key === pick.size; })[0];
    var space = R.spacings.choices.filter(function (x) { return x.key === pick.space; })[0];
    var page = rgb(c.night), back = rgb(t.focus_back), tint = mix(rgb(c.cyan), back, R.mark_tint_alpha);
    var vars = { page: c.night, ink: c.ink, dim: c.dim, faded: t.faded, back: t.focus_back, cyan: c.cyan, yellow: c.yellow, magenta: c.magenta,
                 tint: "rgb(" + tint.join(",") + ")", text: size.text + "px", line: space.line_height, gap: space.part_gap + "px" };
    Object.keys(vars).forEach(function (k) { d.setProperty("--rd-" + k, vars[k]); });
    var need = t.faded_min || R.faded_min, rows = [
      ["Text on the page", ratio(rgb(c.ink), page), 4.5],
      ["Text in the part in focus", ratio(rgb(c.ink), back), 4.5],
      ["Text on a mark's fill", ratio(rgb(c.ink), tint), 4.5],
      ["Faded text on the page", ratio(rgb(t.faded), page), need],
      ["Faded text on the focus background", ratio(rgb(t.faded), back), need],
      ["The focus bar and the dashed line", ratio(rgb(c.cyan), page), 3],
      ["The solid line", ratio(rgb(c.yellow), page), 3],
      ["The dotted line", ratio(rgb(c.magenta), page), 3]];
    var body = $("measures").tBodies[0]; body.textContent = "";
    rows.forEach(function (r) {
      var tr = document.createElement("tr");
      [r[0], r[1].toFixed(2) + " to 1", (r[1] >= r[2] ? "passes" : "too low") + " (needs " + r[2] + ")"].forEach(function (v, i) {
        var td = document.createElement(i ? "td" : "th"); if (!i) td.scope = "row"; td.textContent = v; tr.appendChild(td);
      });
      body.appendChild(tr);
    });
    $("measures").caption.textContent = "Contrast in " + (pick.theme === "device" ? "Follow the device (now " + t.label + ")" : t.label) +
      ": at least 4.5 to 1 for text" + (need > 4.5 ? " (" + need + " for faded text here)" : "") + ", 3 to 1 for lines";
  }
  fetch("reading.json").then(function (r) { return r.json(); }).then(function (data) {
    R = data;
    pick = { theme: R["default"], size: R.sizes["default"], space: R.spacings["default"] };
    chips("c-theme", R.themes, "theme", function (c) { return c.label; });
    chips("c-size", R.sizes.choices, "size", function (c) { return c.label; });
    chips("c-space", R.spacings.choices, "space", function (c) { return c.label; });
    show();
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", show);
  });
  /* A link to a part (#cant-know) opens it. */
  function openFromAddress() { var el = location.hash && document.getElementById(location.hash.slice(1)); if (el && el.tagName === "DETAILS") { el.open = true; el.scrollIntoView(); } }
  openFromAddress(); addEventListener("hashchange", openFromAddress);
})();

/* "Open these five" / "Close these five". A link to one part (design/#standards) opens that part. */
(function () {
  "use strict";
  var b = document.getElementById("openall"), parts = Array.prototype.slice.call(document.querySelectorAll("details.part"));
  function word() { b.textContent = parts.every(function (d) { return d.open; }) ? "Close these five" : "Open these five"; }
  b.addEventListener("click", function () { var on = !parts.every(function (d) { return d.open; }); parts.forEach(function (d) { d.open = on; }); word(); });
  parts.forEach(function (d) { d.addEventListener("toggle", word); });
  function go() { var d = document.getElementById(location.hash.slice(1)); if (d && d.matches("details.part, details.scene")) { d.open = true; d.scrollIntoView(); } }
  addEventListener("hashchange", go); go(); word();
})();

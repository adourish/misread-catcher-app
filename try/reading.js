// Reading settings for every page of the site: colours, text size, line spacing and typeface, from the style guide's
// shared reading choices (chapter 17). The choices are kept only in this browser (localStorage); nothing is sent.
// Loaded in <head>, so a saved choice is in place before the page is drawn. try/menu.py adds the "Reading" button.
"use strict";
(function () {
  var KEY = "misread-reading", root = document.documentElement;
  var GROUPS = [
    { key: "theme", name: "Colours", attr: "data-reading", choices: [["device", "Follow the device"], ["light", "Light"], ["dark", "Dark"], ["warm", "Warm"], ["contrast", "High contrast"]] },
    { key: "size", name: "Text size", attr: "data-reading-size", choices: [["", "As made"], ["small", "Small"], ["medium", "Medium"], ["large", "Large"]] },
    { key: "space", name: "Line spacing", attr: "data-reading-space", choices: [["", "As made"], ["close", "Close"], ["medium", "Medium"], ["open", "Open"]] },
    // Only typefaces every device has, or that fall back safely: the site loads no fonts from elsewhere.
    { key: "font", name: "Typeface", attr: "data-font", choices: [["", "As made"], ["verdana", "Verdana"], ["system", "Your device's own"], ["mono", "Same width letters"]] }];
  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { saved = {}; }

  function apply() {
    GROUPS.forEach(function (g) {
      var v = saved[g.key];
      if (v && (g.key !== "theme" || v !== "device")) root.setAttribute(g.attr, v); else root.removeAttribute(g.attr);
    });
  }
  apply();

  function save() { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) {} }

  function build() {
    var open = document.getElementById("reading-open");
    if (!open) return;
    var panel = document.createElement("section");
    panel.id = "reading-panel"; panel.className = "reading-panel"; panel.hidden = true;
    panel.setAttribute("aria-labelledby", "reading-title");
    var h = document.createElement("h2"); h.id = "reading-title"; h.textContent = "Reading settings"; h.tabIndex = -1;
    var note = document.createElement("p"); note.className = "reading-note";
    note.textContent = "Kept only in this browser, for every page of this site.";
    panel.appendChild(h); panel.appendChild(note);
    GROUPS.forEach(function (g) {
      var box = document.createElement("div"); box.className = "reading-group"; box.setAttribute("role", "group");
      var name = document.createElement("p"); name.className = "reading-name"; name.id = "reading-" + g.key; name.textContent = g.name;
      box.setAttribute("aria-labelledby", name.id); box.appendChild(name);
      var row = document.createElement("div"); row.className = "reading-chips";
      g.choices.forEach(function (c) {
        var b = document.createElement("button"); b.type = "button"; b.className = "sg-chip"; b.textContent = c[1]; b.dataset.value = c[0];
        b.onclick = function () { saved[g.key] = c[0]; save(); apply(); mark(); };
        row.appendChild(b);
      });
      box.appendChild(row); panel.appendChild(box);
    });
    var end = document.createElement("div"); end.className = "reading-end";
    var reset = document.createElement("button"); reset.type = "button"; reset.className = "sg-btn"; reset.textContent = "Back to how it was made";
    reset.onclick = function () { saved = {}; save(); apply(); mark(); };
    var close = document.createElement("button"); close.type = "button"; close.className = "sg-btn main"; close.textContent = "Done";
    close.onclick = function () { show(false); };
    end.appendChild(reset); end.appendChild(close); panel.appendChild(end);
    var nav = open.closest("nav");
    nav.parentNode.insertBefore(panel, nav.nextSibling);

    function mark() {
      GROUPS.forEach(function (g, i) {
        var cur = saved[g.key] || g.choices[0][0];
        panel.querySelectorAll(".reading-group")[i].querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.value === cur)); });
      });
    }
    function show(on) {
      panel.hidden = !on; open.setAttribute("aria-expanded", String(on));
      if (on) { mark(); h.focus(); } else open.focus();
    }
    open.onclick = function () { show(panel.hidden); };
    panel.addEventListener("keydown", function (e) { if (e.key === "Escape") { e.preventDefault(); show(false); } });
    mark();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build); else build();
})();

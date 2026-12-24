/* The calm view's reading choices. Made by tools/make_calm_themes.py from dist/web/reading.json in adourish/Styleguide. Do not edit by hand.
   back, ink: the page and its words. faded: the words outside the part in focus. focus: behind the part in focus. edge: round the buttons. */
"use strict";
self.MC_READING = {
 "themes": [
  {
   "key": "device",
   "name": "Follow the device",
   "light": "light",
   "dark": "dark"
  },
  {
   "key": "light",
   "name": "Light",
   "scheme": "light",
   "back": "#FFFFFF",
   "ink": "#37352F",
   "faded": "#6F6E69",
   "focus": "#F5F5F5",
   "panel": "#F7F7F5",
   "edge": "#6B6A66",
   "cyan": "#1B6CC0",
   "yellow": "#9A6700",
   "magenta": "#AD1A72"
  },
  {
   "key": "dark",
   "name": "Dark",
   "scheme": "dark",
   "back": "#000000",
   "ink": "#C0CCD6",
   "faded": "#777E85",
   "focus": "#0F1011",
   "panel": "#05090D",
   "edge": "#6C7F90",
   "cyan": "#1FA8BB",
   "yellow": "#C9A12A",
   "magenta": "#BD3A9F"
  },
  {
   "key": "warm",
   "name": "Warm",
   "scheme": "light",
   "back": "#FDF6E3",
   "ink": "#47595F",
   "faded": "#647274",
   "focus": "#FEFBF4",
   "panel": "#EEE8D5",
   "edge": "#546A70",
   "cyan": "#2073AF",
   "yellow": "#B08500",
   "magenta": "#D33682"
  },
  {
   "key": "contrast",
   "name": "High contrast",
   "scheme": "dark",
   "back": "#000000",
   "ink": "#FFFFFF",
   "faded": "#ABABAB",
   "focus": "#1F1F1F",
   "panel": "#000000",
   "edge": "#D0D0D0",
   "cyan": "#6FC3DF",
   "yellow": "#FFD700",
   "magenta": "#FF7AD9"
  }
 ],
 "theme": "device",
 "tint": 0.25,
 "bar": 5,
 "sizes": [
  {
   "key": "small",
   "name": "Small",
   "text": 16
  },
  {
   "key": "medium",
   "name": "Medium",
   "text": 18
  },
  {
   "key": "large",
   "name": "Large",
   "text": 22
  }
 ],
 "size": "medium",
 "spacings": [
  {
   "key": "close",
   "name": "Close",
   "line": 1.35,
   "gap": 12
  },
  {
   "key": "medium",
   "name": "Medium",
   "line": 1.55,
   "gap": 16
  },
  {
   "key": "open",
   "name": "Open",
   "line": 1.8,
   "gap": 24
  }
 ],
 "spacing": "medium",
 "fonts": [
  {
   "key": "atkinson",
   "name": "Atkinson Hyperlegible",
   "css": "\"MC Atkinson\", system-ui, sans-serif",
   "files": [
    [
     "MC Atkinson",
     "400",
     "atkinson-hyperlegible-latin-386222.woff2"
    ],
    [
     "MC Atkinson",
     "700",
     "atkinson-hyperlegible-latin-a0b5f6.woff2"
    ]
   ]
  },
  {
   "key": "lexend",
   "name": "Lexend",
   "css": "\"MC Lexend\", system-ui, sans-serif",
   "files": [
    [
     "MC Lexend",
     "100 900",
     "lexend-latin-2be22f.woff2"
    ]
   ]
  },
  {
   "key": "inter",
   "name": "Inter",
   "css": "\"MC Inter\", system-ui, sans-serif",
   "files": [
    [
     "MC Inter",
     "100 900",
     "inter-latin-6327a8.woff2"
    ]
   ]
  },
  {
   "key": "system",
   "name": "This device's own",
   "css": "system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif",
   "files": []
  },
  {
   "key": "verdana",
   "name": "Verdana",
   "css": "Verdana, Geneva, sans-serif",
   "files": []
  },
  {
   "key": "mono",
   "name": "JetBrains Mono",
   "css": "\"MC Mono\", ui-monospace, Consolas, monospace",
   "files": [
    [
     "MC Mono",
     "400",
     "jetbrains-mono-regular.woff2"
    ]
   ]
  }
 ],
 "marks": {
  "not": {
   "name": "Not to do",
   "spoken": "Not to do:"
  },
  "do": {
   "name": "To do",
   "spoken": "To do:"
  },
  "unsure": {
   "name": "Not sure, look twice",
   "spoken": "Not sure:"
  }
 }
};

# Portfolio website

The source of my portfolio site, on the `Portfolio` branch. The site itself is in `site/`.

## How it's built

Plain HTML, CSS and JavaScript, with no frameworks. A small Python script puts my project details into page templates.

```
python tools/build_site.py    # rebuild the pages
python tools/serve.py         # preview at http://127.0.0.1:8781/
                              # edit the texts at http://127.0.0.1:8781/edit/
```

- Text and project details: `site/content/`
- Page templates: `site/templates/`
- Styles, scripts, fonts and pictures: `site/assets/`

The other HTML files in `site/` are generated, so edit the templates instead.

## Credits

| What | Made by | Terms |
| --- | --- | --- |
| How the hero portrait moves away from the pointer, from the [Particles](https://bencho.dev/blocks/particles) block | [Bencho](https://bencho.dev) by Lorenzo Cabra | [MIT](#bencho-particles) |
| The letter swap, custom cursor motion, scroll progress line and page edge fades, rewritten in plain JavaScript | [Animate UI](https://animate-ui.com) by Elliot Sutton | [MIT + Commons Clause](#animate-ui) |
| Cursor arrow, redrawn as a vector and recoloured from "Windows 11 Cursors Concept" | [Jepri Creations](https://www.deviantart.com/jepricreations) | Free to use with credit and a link |
| [Archivo](https://github.com/Omnibus-Type/Archivo) typeface | The Archivo Project Authors | [SIL Open Font License 1.1](site/assets/fonts/OFL-Archivo.txt) |
| [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono) typeface | The JetBrains Mono Project Authors | [SIL Open Font License 1.1](site/assets/fonts/OFL-JetBrainsMono.txt) |
| Le Morne wallpaper in the my.t Box picture | Xavier Coiffic on Unsplash | [Unsplash License](https://unsplash.com/license) |
| [PhoneBox](https://github.com/ersinkoc/phonebox), which Deskmate is based on | Ersin Koç | [MIT](https://github.com/ersinkoc/phonebox/blob/main/LICENSE) |
| Raised button style of the badges in my profile README | [Voxybuns on Uiverse](https://uiverse.io/Voxybuns/lucky-fireant-71) | Shared on Uiverse |

Product names, logos and app screens shown in the project pictures belong to their owners. The logos of the University of Mauritius, Sookdeo Bissoondoyal State College and JA Mascareignes belong to those organisations; they only show where I studied and took part.

## Licensing

The Bencho and Animate UI parts are covered by these licenses. The font licenses are in `site/assets/fonts/`.

### Bencho Particles

```
MIT License

Copyright (c) 2026 Lorenzo Cabra

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### Animate UI

```
MIT + Commons Clause License Condition

Copyright (c) 2025 Elliot Sutton

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, and distribute the Software **as part of an application, website, or product**, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

## Commons Clause Restriction

You may use this Software, including for any commercial purpose, **so long as you do not sell or redistribute the components themselves in their original form—whether alone or in a bundle.**

## No Warranty

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

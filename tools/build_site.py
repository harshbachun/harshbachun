#!/usr/bin/env python3
"""Build the portfolio's HTML pages from its content files.

Reads  site/content/profile.json, projects.json and labels.json (headings,
       buttons and other fixed words)
and    site/templates/*.html
Writes site/index.html, site/404.html, site/work/<slug>/index.html,
       site/sitemap.xml and demo placeholder images in site/assets/img/demo/.

Stops with a list of what to fix if a picture, the CV, a link or a project's
details are missing or wrong, so a broken site is never published.

Standard library only. Run from anywhere:
    python3 tools/build_site.py
"""

import datetime as dt
import hashlib
import html
import json
import re
import shutil
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
TEMPLATES = SITE / "templates"
CONTENT = SITE / "content"

STATUSES = {"SHIPPED", "PROTOTYPE", "IN PROGRESS", "EXPERIMENT", "ARCHIVED"}
SECTIONS = [("00", "about"), ("01", "experience"), ("02", "work"), ("03", "lab"), ("04", "contact")]


def esc(value):
    return html.escape(str(value), quote=True)


def rich(value):
    """Escape, then turn **bold** into <strong>."""
    return re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", esc(value))


def has_page(p):
    """Work projects always get a page; Lab projects only once they have a write-up."""
    return bool(p.get("featured") or p.get("problem"))


def fill(template, values):
    """Replace {{key}} placeholders. Values are inserted as given (escape first)."""

    def sub(match):
        key = match.group(1)
        if key not in values:
            raise KeyError(f"template placeholder '{key}' has no value")
        return str(values[key])

    return re.sub(r"\{\{(\w+)\}\}", sub, template)


def read(path):
    return path.read_text(encoding="utf-8")


def slug_class(status):
    return status.lower().replace(" ", "-")


def placeholder_svg(num, project, show_num=True):
    """A schematic-style placeholder, used until a project has a real screenshot."""
    lines = []
    for x in range(0, 1601, 80):
        lines.append(f'<line x1="{x}" y1="0" x2="{x}" y2="1000"/>')
    for y in range(0, 1001, 80):
        lines.append(f'<line x1="0" y1="{y}" x2="1600" y2="{y}"/>')
    title = esc(project["title"]).upper()
    kind = esc(project["type"]).upper()
    number = (f'  <text x="120" y="560" font-family="ui-monospace, Menlo, Consolas, monospace" font-size="300" font-weight="700" fill="#1f2024">{num}</text>\n'
              if show_num else "")
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" width="1600" height="1000">
  <rect width="1600" height="1000" fill="#121213"/>
  <g stroke="#1d1e21" stroke-width="1">{''.join(lines)}</g>
  <g stroke="#3a3b40" stroke-width="2" fill="none">
    <path d="M80 120V80h40M1520 80h40v40M1560 880v40h-40M120 920H80v-40"/>
    <circle cx="1120" cy="500" r="260"/>
    <circle cx="1120" cy="500" r="180" stroke-dasharray="6 10"/>
    <path d="M820 500h600M1120 200v600"/>
  </g>
  <circle cx="1120" cy="500" r="8" fill="#0066ff"/>
{number}  <text x="120" y="840" font-family="system-ui, sans-serif" font-size="64" font-weight="800" fill="#edebe6">{title}</text>
  <text x="120" y="890" font-family="ui-monospace, Menlo, Consolas, monospace" font-size="24" letter-spacing="4" fill="#6b6a66">{kind} · SCREENSHOT TO COME</text>
</svg>
"""


def favicon_svg():
    return """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <rect width="32" height="32" fill="#0b0b0c"/>
  <rect x="7" y="22" width="18" height="3" fill="#0066ff"/>
  <text x="16" y="18" text-anchor="middle" font-family="system-ui, sans-serif" font-size="14" font-weight="800" fill="#edebe6">HB</text>
</svg>
"""


class BuildError(Exception):
    """Something in the content is wrong; nothing should be published."""


# What every project needs, and what it also needs once it has its own page.
FIELDS = ("slug", "title", "type", "year", "status", "summary", "stack")
PAGE_FIELDS = ("problem", "role", "decisions", "broke", "next")


def check_content(profile, projects, labels):
    """Find mistakes before anything is written, and report them all at once."""
    errors = []

    def need_file(path, what, kinds):
        """The file must exist (with the same capitals, as GitHub's server cares) and really be that kind of file."""
        target = SITE / path
        if not target.is_file() or target.name not in {f.name for f in target.parent.iterdir()}:
            errors.append(f"{what}: site/{path} is missing")
        elif not any(sign in target.read_bytes()[:16] for sign in kinds):
            errors.append(f"{what}: site/{path} is empty or not the right kind of file")

    def need_url(url, what):
        parts = urlparse(url)
        if parts.scheme != "https" or "." not in parts.netloc or " " in url:
            errors.append(f"{what}: {url!r} is not a full https:// address")

    need_file(profile["contact"]["cv"], "CV", (b"%PDF",))
    need_file("assets/img/link-preview.png", "Link preview picture", (b"PNG",))
    for key in ("linkedin", "github"):
        need_url(profile["contact"][key], f"Contact {key}")
    need_url(profile["site_url"], "Site address")

    for key in ("name", "short_name", "title", "description", "intro"):
        if not profile.get(key):
            errors.append(f"Profile: '{key}' is empty")
    for key, text in labels.items():
        if not text:
            errors.append(f"Labels: '{key}' is empty")

    for group in ("roles", "education"):
        for i, entry in enumerate(profile["experience"][group], 1):
            for key in ("when", "title", "where"):
                if not entry.get(key):
                    errors.append(f"Experience {group} {i}: '{key}' is missing or empty")

    seen = set()
    for i, p in enumerate(projects, 1):
        name = p.get("slug") or p.get("title") or f"project {i}"
        for key in FIELDS + (PAGE_FIELDS if has_page(p) else ()):
            if not p.get(key):
                errors.append(f"{name}: '{key}' is missing or empty")
        slug = p.get("slug", "")
        if slug and not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", slug):
            errors.append(f"{name}: slug can only use a-z, 0-9 and single hyphens")
        if slug in seen:
            errors.append(f"{name}: two projects use this slug, so one page would replace the other")
        seen.add(slug)
        if p.get("status") and p["status"] not in STATUSES:
            errors.append(f"{name}: unknown status {p['status']!r}")
        for key in ("image", "preview_image"):
            if p.get(key):
                need_file(p[key], f"{name} {key}", (b"WEBP", b"PNG", b"\xff\xd8", b"<svg"))
        if p.get("image") and not p.get("image_alt"):
            errors.append(f"{name}: the picture needs an 'image_alt' description")
        for key in ("code", "demo"):
            if p.get("links", {}).get(key):
                need_url(p["links"][key], f"{name} {key} link")

    if errors:
        raise BuildError("\n".join(errors))


class Links(HTMLParser):
    """Collects a page's ids and every address it points to."""

    def __init__(self):
        super().__init__()
        self.ids, self.targets = set(), set()

    def handle_starttag(self, tag, attrs):
        for key, value in attrs:
            if not value:
                continue
            if key == "id":
                self.ids.add(value)
            elif key in ("href", "src", "data-preview-img"):
                self.targets.add(value)
            elif key in ("srcset", "data-preview-set"):
                self.targets.update(part.split()[0] for part in value.split(","))


def check_pages(site_path):
    """Check that everything the finished pages link to on this site exists."""
    pages = {}
    for path in [SITE / "index.html", SITE / "404.html", *(SITE / "work").glob("*/index.html")]:
        pages[path.resolve()] = parser = Links()
        parser.feed(read(path))
    errors = []
    for path, parser in pages.items():
        for target in sorted(parser.targets):
            parts = urlparse(target)
            if parts.scheme or parts.netloc:
                if not target.startswith(("https://", "mailto:")):
                    errors.append(f"{path.relative_to(SITE.resolve())}: odd link {target!r}")
                continue
            if parts.path.startswith(site_path):
                file = SITE / parts.path[len(site_path):]
            else:
                file = path.parent / parts.path if parts.path else path
            file = file.resolve()
            if file.is_dir():
                file = file / "index.html"
            if not file.is_file():
                errors.append(f"{path.relative_to(SITE.resolve())}: {target!r} doesn't exist")
            elif parts.fragment and file in pages and parts.fragment not in pages[file].ids:
                errors.append(f"{path.relative_to(SITE.resolve())}: no section for {target!r}")
    if errors:
        raise BuildError("\n".join(errors))


def cursor_attrs(p):
    """Per-project developer-cursor colour (dev-cursor.js). No colour = Digital Blue default."""
    if not p.get("cursor_color"):
        return ""
    return f' data-cursor-color="{esc(p["cursor_color"])}" data-cursor-ink="{esc(p.get("cursor_ink", "light"))}"'


def image_set(image, root=""):
    """The picture's smaller copies (tools/make_image_sizes.py) as a srcset value, or "" if it has none."""
    path = SITE / image
    copies = [(w, path.with_name(f"{path.stem}-{w}{path.suffix}")) for w in (800, 1200)]
    if path.suffix != ".webp" or not all(copy.exists() for _, copy in copies):
        return ""
    folder = root + image.rsplit("/", 1)[0]
    return ", ".join([f"{folder}/{copy.name} {w}w" for w, copy in copies] + [f"{root}{image} 1600w"])


def srcset(image, sizes, root=""):
    """srcset and sizes attributes, so each screen loads the smallest picture that stays sharp."""
    copies = image_set(image, root)
    return f' srcset="{copies}" sizes="{sizes}"' if copies else ""


# Displayed picture widths: the whole column, 7 of 12 columns, and the Lab card.
SIZES_FULL = "(min-width: 80rem) 1184px, 92vw"
SIZES_WORK = "(min-width: 80rem) 680px, (min-width: 64rem) 54vw, 92vw"
SIZES_LAB = "(min-width: 80rem) 480px, 40vw"


def styles(root):
    """All the CSS, without comments, to sit inside the page so the first paint waits for no other file."""
    css = "\n".join((SITE / "assets" / "css" / f"{name}.css").read_text(encoding="utf-8")
                    for name in ("tokens", "base", "layout", "components"))
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    css = re.sub(r"\s*\n\s*", "\n", css).strip()
    return css.replace('url("../', f'url("{root}assets/')


def portrait_size(name):
    """The portrait's columns and rows, counted as portrait.js does, for the CSS that holds its space."""
    lines = (SITE / "assets" / "art" / name).read_text(encoding="utf-8").splitlines()
    while lines and not lines[0].strip():
        lines.pop(0)
    while lines and not lines[-1].strip():
        lines.pop()
    return f"--cols: {max(map(len, lines))}; --rows: {len(lines)}"


def section_label(text, page_name=""):
    """Section label with its slashes wrapped, so CSS can fade them (statusbar.js does the same).
    A project page adds its name, which CSS hides where the bar is short of room."""
    label = re.sub(r" (/+) ", r' <span class="slashes" aria-hidden="true">\1</span> ', esc(text))
    if page_name:
        label += f'<span class="statusbar__page"> <span class="slashes" aria-hidden="true">/</span> {esc(page_name)}</span>'
    return label


def nav_markup(root, labels, current=None):
    nav, menu = [], []
    for num, anchor in SECTIONS:
        name = esc(labels[f"nav_{anchor}"])
        current_attr = ' aria-current="true"' if current == anchor else ""
        nav.append(f'<li><a href="{root}#{anchor}" data-nav="{anchor}"{current_attr}>{name}</a></li>')
        menu.append(f'<li><a href="{root}#{anchor}" data-menu-link><span class="label">{num}</span>{name}</a></li>')
    return "\n            ".join(nav), "\n          ".join(menu)


def label_values(labels):
    """The fixed words, as {{t_...}} placeholders."""
    return {f"t_{key}": esc(text) for key, text in labels.items()}


def version(files):
    """A short code for the files' contents, the same on Windows and on GitHub's servers."""
    digest = hashlib.sha256()
    for file in files:
        data = file.read_bytes()
        digest.update(data if b"\0" in data else data.replace(b"\r\n", b"\n"))
    return digest.hexdigest()[:8]


def add_versions(markup):
    """Put ?v=<code> on every file a page uses. A changed file gets a new address, so
    browsers that saved the old copy fetch the new one. Scripts share one code,
    which main.js passes on to the rest."""
    codes = {}

    def sub(match):
        path = match.group(0)
        file = SITE / path
        if path not in codes:
            scripts = file.parent.glob("*.js") if file.suffix == ".js" else [file]
            codes[path] = version(sorted(scripts)) if file.is_file() else ""
        return f"{path}?v={codes[path]}" if codes[path] else path

    return re.sub(r"assets/[\w./-]+\.(?:js|woff2|webp|png|jpg|svg|pdf)\b", sub, markup)


def page(base, profile, labels, *, root, title, description, canonical, kind, main,
         bar_docked, bar_section, bar_page="", current=None, robots="", head_extra="", tab_title=None):
    year = max(2027, dt.date.today().year)  # 2027: this version is released after New Year
    nav_items, menu_items = nav_markup(root, labels, current)
    return add_versions(fill(base, {
        **label_values(labels),
        "name": esc(profile["name"]),
        "page_title": esc(title),
        "tab_title": esc(tab_title or title),
        "page_description": esc(description),
        "canonical": esc(canonical),
        "share_image": esc(profile["site_url"].rstrip("/") + "/assets/img/link-preview.png"),
        "share_image_alt": esc(f'{profile["name"]}. {profile["intro"]}'),
        "robots": robots,
        "root": root,
        "styles": styles(root),
        "head_extra": head_extra,
        "page_kind": kind,
        "bar_docked": bar_docked,
        "bar_section": section_label(bar_section, bar_page),
        "nav_items": nav_items,
        "menu_items": menu_items,
        "tz_label": esc(profile["telemetry"]["tz_label"]),
        "main": main,
        "year": year,
        "last_year": year - 1,  # the footer swaps from this one
    }))


def build():
    profile = json.loads(read(CONTENT / "profile.json"))
    projects = json.loads(read(CONTENT / "projects.json"))["projects"]
    labels = json.loads(read(CONTENT / "labels.json"))
    base = read(TEMPLATES / "base.html")
    site_url = profile["site_url"].rstrip("/") + "/"
    site_path = urlparse(site_url).path or "/"

    check_content(profile, projects, labels)

    def bar_label(anchor):
        num = next(n for n, a in SECTIONS if a == anchor)
        return f'{num} /// {labels["nav_" + anchor]}'

    # Assets that the build owns
    demo_dir = SITE / "assets" / "img" / "demo"
    if demo_dir.exists():
        shutil.rmtree(demo_dir)
    demo_dir.mkdir(parents=True)
    for i, p in enumerate(projects, 1):
        p["num"] = f"{i:02d}"
        p["has_picture"] = bool(p.get("image"))
        if not p["has_picture"]:
            (demo_dir / f"{p['slug']}.svg").write_text(placeholder_svg(p["num"], p), encoding="utf-8")
            p["image"] = f"assets/img/demo/{p['slug']}.svg"
            p["image_alt"] = f"Placeholder image for {p['title']}"
            if not p.get("featured"):
                # Lab hover preview: same visual without the big number (the page overlays it, swap-text.js animates it).
                (demo_dir / f"{p['slug']}-preview.svg").write_text(placeholder_svg(p["num"], p, show_num=False), encoding="utf-8")
                p["preview_image"] = f"assets/img/demo/{p['slug']}-preview.svg"
        p.setdefault("preview_image", p["image"])
    (SITE / "assets" / "img" / "favicon.svg").write_text(favicon_svg(), encoding="utf-8")

    featured = [p for p in projects if p.get("featured")]
    lab = [p for p in projects if not p.get("featured")]

    # Work readout panels
    work_items = []
    for p in featured:
        stack = "".join(f"<li>{esc(s)}</li>" for s in p["stack"])
        work_items.append(f"""            <article class="readout" aria-labelledby="w-{p['slug']}">
              <a class="readout__media" data-dev-cursor{cursor_attrs(p)} href="work/{p['slug']}/" tabindex="-1" aria-hidden="true">
                <img src="{p['image']}"{srcset(p['image'], SIZES_WORK)} alt="" width="1600" height="1000" loading="lazy" decoding="async" />
              </a>
              <div class="readout__body">
                <p class="readout__meta label"><span>{p['num']}</span><span class="status status--{slug_class(p['status'])}">{esc(p['status'])}</span><span>{esc(p['type'])}</span><span>{p['year']}</span></p>
                <h3 class="readout__title" id="w-{p['slug']}">{esc(p['title'])}</h3>
                <p class="readout__summary">{esc(p['summary'])}</p>
                <ul class="readout__stack label" aria-label="{esc(labels['spec_built_with'])}">{stack}</ul>
                <a class="readout__link label" href="work/{p['slug']}/">{esc(labels['open_log'])}<span class="visually-hidden"> for {esc(p['title'])}</span></a>
              </div>
            </article>""")

    # Lab index rows
    lab_items = []
    for p in lab:
        links = p.get("links", {})
        external = "" if has_page(p) else (links.get("demo") or links.get("code") or "")
        if has_page(p):
            tag, href = "a", f' href="work/{p["slug"]}/"'
        elif external:
            tag, href = "a", f' href="{esc(external)}" rel="noopener" target="_blank"'
        else:
            tag, href = "div", ""
        arrow = '&nbsp;<span aria-hidden="true">↗</span><span class="visually-hidden"> (opens in a new tab)</span>' if external else ""
        lab_items.append(f"""              <li>
                <{tag} class="lab__row"{href}{cursor_attrs(p)} data-preview-img="{p['preview_image']}" data-preview-set="{image_set(p['preview_image'])}" data-preview-caption="{esc(p['summary'])}"{" data-preview-picture" if p["has_picture"] else ""}>
                  <span class="lab__num label">{p['num']}</span>
                  <span class="lab__title">{esc(p['title'])}{arrow}</span>
                  <span class="lab__meta"><span class="lab__type label">{esc(p['type'])}</span><span class="lab__year label">{p['year']}</span></span>
                  <span class="lab__status"><span class="status status--{slug_class(p['status'])} label">{esc(p['status'])}</span></span>
                </{tag}>
              </li>""")

    about = profile["about"]
    # In the About text, **words** become bold and ***words*** bold and blue.
    def emphasis(text):
        text = re.sub(r"\*{3}(.+?)\*{3}", r'<strong class="about__accent">\1</strong>', esc(text))
        return re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", text)

    about_paragraphs = "\n".join(f"              <p>{emphasis(t)}</p>" for t in about["paragraphs"])
    def readout_row(row):
        k, v, *extra = row
        if extra and extra[0] == "flag-mu":
            flag = '<span class="flag-lines" role="img" aria-label="Flag of Mauritius"><i></i><i></i><i></i><i></i></span>'
            return f'              <div class="spec__row"><dt class="label">{esc(k)}</dt><dd class="spec__place">{esc(v)}{flag}</dd></div>'
        return f'              <div class="spec__row"><dt class="label">{esc(k)}</dt><dd>{esc(v)}</dd></div>'
    about_readout = "\n".join(readout_row(r) for r in about["readout"])

    def points(note):
        """A role's description: one paragraph, or a list of points."""
        if isinstance(note, str):
            return f'<p class="record__note">{esc(note)}</p>'
        return '<ul class="record__note org__points">' + "".join(f"<li>{esc(t)}</li>" for t in note) + "</ul>"

    def org_groups(entries, logos):
        """Roles grouped by organisation: a menu, and one block of content each."""
        groups = {}
        for e in entries:
            groups.setdefault(e["where"], []).append(e)
        tabs, panels = [], []
        for i, (org, roles) in enumerate(groups.items(), 1):
            first = i == 1
            tabs.append(f"""              <button class="org__tab" type="button" role="tab" id="org-tab-{i}" aria-controls="org-{i}" aria-selected="{'true' if first else 'false'}" tabindex="{0 if first else -1}">{esc(org)}</button>""")
            items = "\n".join(f"""                  <li class="org__role">
                    <p class="record__when label">{esc(e["when"])}</p>
                    <h4 class="org__title">{esc(e["title"])}</h4>""" + (f"""
                    {points(e["note"])}""" if e.get("note") else "") + (f"""
                    <p class="record__result"><span class="status status--shipped label">{esc(e["result"])}</span></p>""" if e.get("result") else "") + """
                  </li>""" for e in roles)
            logo = f'\n                <div class="org__logo"><img src="{esc(logos[org])}" alt="" width="128" height="128" loading="lazy" decoding="async" /></div>' if org in logos else ""
            panels.append(f"""              <div class="org__panel{' is-active' if first else ''}" role="tabpanel" id="org-{i}" aria-labelledby="org-tab-{i}" tabindex="0">
                <h3 class="org__name">{esc(org)}</h3>{logo}
                <ol class="org__roles">
{items}
                </ol>
              </div>""")
        return "\n".join(['          <div class="org" data-orgs>',
            '            <div class="org__split">',
            '            <div class="org__menu" role="tablist" aria-orientation="vertical" aria-label="Organisations">',
            '              <span class="org__highlight" aria-hidden="true"></span>', *tabs, "            </div>",
            '            <div class="org__panels">', *panels, "            </div>", "            </div>", "          </div>"])

    def record_rows(entries):
        rows = []
        for e in entries:
            note = f'<p class="record__note">{esc(e["note"])}</p>' if e.get("note") else ""
            result = f'<p class="record__result"><span class="status status--shipped label">{esc(e["result"])}</span></p>' if e.get("result") else ""
            details = f'\n              <div class="record__details">{note}{result}</div>' if note or result else ""
            rows.append(f"""            <li class="record__row">
              <span class="record__when label">{esc(e["when"])}</span>
              <h4 class="record__title">{esc(e["title"])}</h4>
              <span class="record__where">{esc(e["where"])}</span>{details}
            </li>""")
        return "\n".join(rows)

    contact = profile["contact"]
    tel = profile["telemetry"]

    def art(name):
        return esc(read(SITE / "assets" / "art" / name).rstrip("\n"))

    home_main = fill(read(TEMPLATES / "home.html"), {
        **label_values(labels),
        "name": esc(profile["name"]),
        "portrait_label": esc(profile["portrait_label"]),
        "portrait_desktop": art("portrait-desktop.txt"),
        "intro": esc(profile["intro"]),
        "tz_label": esc(tel["tz_label"]),
        "work_items": "\n".join(work_items),
        "lab_items": "\n".join(lab_items),
        "lab_first_image": lab[0]["preview_image"] if lab else "",
        "lab_first_srcset": srcset(lab[0]["preview_image"], SIZES_LAB) if lab else "",
        "experience_orgs": org_groups(profile["experience"]["roles"], profile["experience"].get("logos", {})),
        "experience_education": record_rows(profile["experience"]["education"]),
        "portrait_size": portrait_size("portrait-desktop.txt"),
        "lab_first_num": lab[0]["num"] if lab else "",
        "lab_first_cursor": (cursor_attrs(lab[0]) + (" data-picture" if lab[0]["has_picture"] else "")) if lab else "",
        "lab_first_summary": esc(lab[0]["summary"]) if lab else "",
        "about_paragraphs": about_paragraphs,
        "about_readout": about_readout,
        "contact_invite": esc(contact["invite"]),
        "email": esc(contact["email"]),
        "email_label": esc(contact["email"]).replace("@", "<wbr>@"),
        "linkedin": esc(contact["linkedin"]),
        "linkedin_label": esc(contact["linkedin"].replace("https://www.", "").rstrip("/")).replace("/", "/<wbr>"),
        "github": esc(contact["github"]),
        "github_label": esc(contact["github"].replace("https://", "").rstrip("/")).replace("/", "/<wbr>"),
        "cv": esc(contact["cv"]),
    })
    telemetry_meta = (
        f'<meta name="hb:timezone" content="{esc(tel["timezone"])}" />'
    )
    index_html = page(
        base, profile, labels, root="", title=profile["title"], description=profile["description"],
        canonical=site_url, kind="home", main=home_main, bar_docked="true", bar_section=bar_label("about"),
        head_extra=telemetry_meta,
    )
    (SITE / "index.html").write_text(index_html, encoding="utf-8")

    # Project pages
    work_dir = SITE / "work"
    if work_dir.exists():
        shutil.rmtree(work_dir)
    project_tpl = read(TEMPLATES / "project.html")
    with_pages = [p for p in projects if has_page(p)]
    for i, p in enumerate(with_pages):
        nxt = with_pages[(i + 1) % len(with_pages)]
        root = "../../"
        links = p.get("links", {})
        status_text = esc(p["status"]) + (f' ({esc(p["version"])})' if p.get("version") else "")
        spec = [("spec_status", status_text), ("spec_type", esc(p["type"])), ("spec_year", p["year"]),
                ("spec_built_with", " · ".join(esc(s) for s in p.get("built_with", p["stack"])))]
        if links.get("code"):
            spec.append(("spec_code", f'<a href="{esc(links["code"])}" rel="noopener" target="_blank">{esc(labels["code_link"])}</a>'))
        elif links.get("code_note"):
            spec.append(("spec_code", esc(links["code_note"])))
        if links.get("demo"):
            spec.append(("spec_demo", f'<a href="{esc(links["demo"])}" rel="noopener" target="_blank">{esc(labels["demo_link"])}</a>'))
        main = fill(project_tpl, {
            **label_values(labels),
            "root": root,
            "num": p["num"],
            "status": esc(p["status"]),
            "status_class": slug_class(p["status"]),
            "type": esc(p["type"]),
            "year": p["year"],
            "title": esc(p["title"]),
            "summary": esc(p["summary"]),
            "image": p["image"],
            "image_srcset": srcset(p["image"], SIZES_FULL, root),
            "image_alt": esc(p.get("image_alt", "")),
            "problem": esc(p["problem"]),
            "role": esc(p["role"]),
            "decisions": "".join(f"<li>{rich(x)}</li>" for x in p["decisions"]),
            "broke": "".join(f"<li>{rich(x)}</li>" for x in p["broke"]),
            "next": "".join(f"<li>{rich(x)}</li>" for x in p["next"]),
            "spec_rows": "\n".join(
                f'              <div class="spec__row"><dt class="label">{esc(labels[k])}</dt><dd>{v}</dd></div>' for k, v in spec
            ),
            "next_slug": nxt["slug"],
            "next_title": esc(nxt["title"]),
        })
        out = work_dir / p["slug"] / "index.html"
        out.parent.mkdir(parents=True, exist_ok=True)
        section = "work" if p.get("featured") else "lab"
        out.write_text(page(
            base, profile, labels, root=root, title=f"{p['title']} - {profile['name']}", tab_title=f"{p['title']} - {profile['short_name']}", description=p["summary"],
            canonical=f"{site_url}work/{p['slug']}/", kind="project", main=main, bar_docked="true",
            bar_section=bar_label(section), bar_page=p["title"], current=section,
        ), encoding="utf-8")

    # 404 (served at any path, so links use the site's absolute path)
    (SITE / "404.html").write_text(page(
        base, profile, labels, root=site_path, title=f"{labels['missing_nav']} - {profile['name']}", tab_title=f"{labels['missing_nav']} - {profile['short_name']}", description="Page not found.",
        canonical=site_url, kind="404", main=fill(read(TEMPLATES / "404.html"), {**label_values(labels), "root": site_path}),
        bar_docked="true", bar_section=f"-- /// {labels['missing_nav']}", robots='<meta name="robots" content="noindex" />',
    ), encoding="utf-8")

    # Sitemap
    urls = [site_url] + [f"{site_url}work/{p['slug']}/" for p in with_pages]
    today = dt.date.today().isoformat()
    (SITE / "sitemap.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "".join(f"  <url><loc>{esc(u)}</loc><lastmod>{today}</lastmod></url>\n" for u in urls)
        + "</urlset>\n", encoding="utf-8")
    # No robots.txt: crawlers only read it at the domain's root, which this site doesn't own.
    (SITE / ".nojekyll").write_text("", encoding="utf-8")

    check_pages(site_path)
    print(f"Built {1 + len(with_pages)} pages + 404 ({len(featured)} featured, {len(lab)} lab).")


if __name__ == "__main__":
    try:
        build()
    except BuildError as error:
        # A failed build stops the publish workflow, so the live site stays as it was.
        sys.exit(f"Build stopped. Fix these first:\n{error}")

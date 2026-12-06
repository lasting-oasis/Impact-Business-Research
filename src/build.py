#!/usr/bin/env python3
"""Build the Impact Business Research page from data.py, shell.html and hero.js.

Usage: python3 -I build.py <out_dir> [--local-font <woff2>] [--local-three <three.min.js>]

Both options are for preview builds only. --local-font embeds the font file, and --local-three
points the page at a copy of the 3D library on this machine, so the page renders offline.
The published build links the font from Google Fonts and loads three.js r128 from the same
address the Solutions and Network sites use.
"""
import base64
import html
import json
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import data as D  # noqa: E402

THREE_URL = "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"
DESCRIPTION = ("Impact Business Research: guides and courses on how a business works, how to make it formal, "
               "measure it and automate what works, with checks for network members who deliver services.")


def typo(s):
    return s.replace("'", "’")


def esc(s):
    return html.escape(typo(s), quote=False)


def attr(s):
    return html.escape(s, quote=True)


def fonts(local_font):
    if local_font:
        b64 = base64.b64encode(pathlib.Path(local_font).read_bytes()).decode("ascii")
        return (
            '<style>@font-face{font-family:"Bricolage Grotesque";font-style:normal;font-display:block;'
            f'font-weight:200 800;font-stretch:75% 100%;src:url(data:font/woff2;base64,{b64}) format("woff2-variations")}}</style>'
        )
    return (
        '<link rel="preconnect" href="https://fonts.googleapis.com">\n'
        '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n'
        '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:'
        'opsz,wdth,wght@12..96,75..100,200..800&amp;display=swap">'
    )


def canonical():
    if not D.SITE_URL:
        return ""
    return f'<link rel="canonical" href="{attr(D.SITE_URL)}">\n<meta property="og:url" content="{attr(D.SITE_URL)}">\n'


def nav():
    return "\n".join(f'      <a href="#{key}">{esc(words)}</a>' for key, words in D.NAV)


def hero_buttons():
    return "\n".join(f'        <a class="btn {style}" href="#{key}">{esc(words)}</a>' for key, words, style in D.HERO_BUTTONS)


def stage_buttons():
    return "\n".join(
        f'    <button type="button" class="stage-btn" data-stage="{i}" aria-pressed="{"true" if i == D.FIRST_STAGE else "false"}">'
        f'{esc(s["label"])}</button>'
        for i, s in enumerate(D.STAGES)
    )


def recorded(stage):
    return sum(1 for v in stage["x"] if v is not None)


def first_status():
    """What the card says before the script runs, or when it cannot: the opening stage, already answered."""
    stage = D.STAGES[D.FIRST_STAGE]
    return D.STATUS["found" if stage["waves"] else "fizzled"]


def scene_say(stage):
    return (f"An illustration, not real data: five inputs, the business records, send signals through two hidden "
            f"layers into one output, which charges up and gives an answer. Stage: {stage['title']}. "
            f"Output: {stage['answer']}.")


def flat():
    """A still drawing of the network for a visitor without scripts: the opening stage, after its run."""
    stage = D.STAGES[D.FIRST_STAGE]
    ins = [(230, 90 + i * 55) for i in range(5)]
    h1 = [(500, 58 + j * 46) for j in range(7)]
    h2 = [(760, 80 + k * 46) for k in range(6)]
    out = (1010, 180)
    lines = []
    for a in ins:
        for b in h1:
            lines.append((a, b))
    for a in h1:
        for b in h2:
            lines.append((a, b))
    for a in h2:
        lines.append((a, out))
    parts = ['    <svg class="net-flat" viewBox="0 0 1200 400" aria-hidden="true" font-weight="700">']
    parts.append('      <g stroke="#FFDB1F" stroke-opacity=".28" stroke-width="1.2">'
                 + "".join(f'<line x1="{a[0]}" y1="{a[1]}" x2="{b[0]}" y2="{b[1]}"/>' for a, b in lines) + "</g>")
    for (x, y), name, v in zip(ins, D.INPUTS, stage["x"]):
        parts.append(f'      <circle cx="{x}" cy="{y}" r="15" fill="#1838B4" stroke="#8FA6FF" stroke-width="3"/>'
                     f'<circle cx="{x}" cy="{y}" r="5" fill="#FFF"/>'
                     f'<text x="{x - 30}" y="{y + 6}" text-anchor="end" fill="#FFF" font-size="18">{esc(name)}</text>')
    for x, y in h1 + h2:
        parts.append(f'      <circle cx="{x}" cy="{y}" r="12" fill="#FFDB1F" stroke="#FFF" stroke-width="2.5"/>')
    parts.append(f'      <circle cx="{out[0]}" cy="{out[1]}" r="62" fill="none" stroke="#FFDB1F" stroke-width="5"/>'
                 f'<circle cx="{out[0]}" cy="{out[1]}" r="44" fill="#FFDB1F" stroke="#FFF" stroke-width="4"/>'
                 f'<circle cx="{out[0]}" cy="{out[1]}" r="15" fill="#000"/>')
    for x, name, color in zip((230, 630, 1010), D.COLUMNS, ("#8FA6FF", "#C9CED9", "#FFDB1F")):
        parts.append(f'      <text x="{x}" y="24" text-anchor="middle" fill="{color}" font-size="15" font-weight="800" '
                     f'letter-spacing="1.5">{esc(name.upper())}</text>')
    parts.append("    </svg>")
    return "\n".join(parts)


def legend():
    return "\n".join(f'    <li><span class="key {key}"></span>{esc(words)}</li>' for key, words in D.LEGEND)


def layers():
    out = []
    for num, name, style, line, detail, also in D.LAYERS:
        extra = f'\n        <p class="also">{esc(also)}</p>' if also else ""
        out.append(f"""      <article class="layer">
        <h3 class="d {style}">{num} · {esc(name)}</h3>
        <div class="layer-body">
        <b>{esc(line)}</b>
        <p>{esc(detail)}</p>{extra}
        </div>
      </article>""")
    return "\n".join(out)


def paths():
    out = []
    for name, layer, style, chips, state, line, lead in D.PATHS:
        tags = [f'<span class="chip {style}">{esc(layer)}</span>']
        tags += [f'<span class="chip">{esc(c)}</span>' for c in chips]
        tags.append(f'<span class="chip{"" if lead else " plan"}">{esc(state)}</span>')
        start = f'\n        <a href="#paths">{esc(D.PATH_START)}</a>' if lead else ""
        out.append(f"""      <article class="path{' lead' if lead else ''}">
        <p class="path-chips">{''.join(tags)}</p>
        <h3 class="d">{esc(name)}</h3>
        <p>{esc(line)}</p>{start}
      </article>""")
    return "\n".join(out)


def choices():
    return "\n".join(f"      <li><b>{esc(head)}</b> {esc(body)}</li>" for head, body in D.CHOICES)


def family():
    return "\n".join(
        f'      <a class="{key}" href="{attr(url)}"><b>{esc(name)}</b><span>{esc(line)}</span></a>'
        for key, name, line, url in D.FAMILY
    )


def contact():
    """The contact line. Until official details are approved it says so, in words a visitor can see."""
    phone, email = D.CONTACT["phone"].strip(), D.CONTACT["email"].strip()
    bits = []
    if phone:
        digits = "".join(ch for ch in phone if ch.isdigit())
        bits.append(f'<a href="tel:+{attr(digits)}">{esc(phone)}</a>')
    if email:
        bits.append(f'<a href="mailto:{attr(email)}">{esc(email)}</a>')
    words = " · ".join(bits) if bits else esc(D.CONTACT_PENDING)
    return f'    <p class="contact" id="contact">Contact: {words}</p>'


def hero_data():
    """What hero.js needs, as JSON. It goes into a script tag, so it must not be able to end one."""
    blob = {
        "stages": D.STAGES, "first": D.FIRST_STAGE, "inputs": D.INPUTS, "columns": D.COLUMNS,
        "missing": D.MISSING, "status": D.STATUS, "waiting": D.WAITING,
    }
    return json.dumps(blob, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")


def hero_script():
    code = (HERE / "hero.js").read_text(encoding="utf-8").strip()
    assert "{{" not in code and "</script" not in code.lower()
    return code


def render(local_font=None, local_three=None):
    three = pathlib.Path(local_three).resolve().as_uri() if local_three else THREE_URL
    first = D.STAGES[D.FIRST_STAGE]
    page = (HERE / "shell.html").read_text(encoding="utf-8")
    for key, value in {
        "{{FONTS}}": fonts(local_font),
        "{{CANONICAL}}": canonical(),
        "{{DESCRIPTION}}": attr(DESCRIPTION),
        "{{NAV}}": nav(),
        "{{HEAD_BUTTON}}": esc(D.HEAD_BUTTON),
        "{{PREVIEW_TAG}}": esc(D.PREVIEW_TAG),
        "{{HEADLINE}}": esc(D.HEADLINE),
        "{{LEDE}}": esc(D.LEDE),
        "{{HERO_BUTTONS}}": hero_buttons(),
        "{{CARD_TITLE}}": esc(first["title"]),
        "{{CARD_TEXT}}": esc(first["text"]),
        "{{CARD_RECORDED}}": str(recorded(first)),
        "{{INPUT_COUNT}}": str(len(D.INPUTS)),
        "{{CARD_STATUS}}": esc(first_status()),
        "{{NO_RUNS}}": esc(D.NO_RUNS),
        "{{STAGE_BUTTONS}}": stage_buttons(),
        "{{RUN_AGAIN}}": esc(D.RUN_AGAIN),
        "{{ILLUSTRATION}}": esc(D.ILLUSTRATION),
        "{{FLAT}}": flat(),
        "{{FIRST_ANSWER}}": esc(first["answer"]),
        "{{SCENE_SAY}}": esc(scene_say(first)),
        "{{LEGEND}}": legend(),
        "{{LAYERS_HEAD}}": esc(D.LAYERS_HEAD),
        "{{LAYERS_LEDE}}": esc(D.LAYERS_LEDE),
        "{{LAYERS}}": layers(),
        "{{PATHS_HEAD}}": esc(D.PATHS_HEAD),
        "{{PATHS_LEDE}}": esc(D.PATHS_LEDE),
        "{{PATHS}}": paths(),
        "{{PATHS_ALL}}": esc(D.PATHS_ALL),
        "{{CERTIFY_HEAD}}": esc(D.CERTIFY_HEAD),
        "{{CERTIFY_LEDE}}": esc(D.CERTIFY_LEDE),
        "{{CHOICES}}": choices(),
        "{{LOG_HEAD}}": esc(D.LOG_HEAD),
        "{{LOG_TEXT}}": esc(D.LOG_TEXT),
        "{{LOG_BUTTON}}": esc(D.LOG_BUTTON),
        "{{FAMILY_HEAD}}": esc(D.FAMILY_HEAD),
        "{{FAMILY}}": family(),
        "{{CONTACT}}": contact(),
        "{{HERO_DATA}}": hero_data(),
        "{{THREE}}": attr(three),
        "{{HERO}}": hero_script(),   # last, so nothing above can be mistaken for a placeholder inside it
    }.items():
        assert key in page, key
        page = page.replace(key, value)
    assert "{{" not in page
    return page


def build(out_dir, local_font=None, local_three=None):
    page = render(local_font, local_three)
    out = pathlib.Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    (out / "index.html").write_text(page, encoding="utf-8")
    print(f"{out / 'index.html'}: {len(page):,} bytes")


if __name__ == "__main__":
    args = sys.argv[1:]
    local = {"--local-font": None, "--local-three": None}
    for flag in local:
        if flag in args:
            i = args.index(flag)
            if i + 1 >= len(args):
                sys.exit(__doc__)
            local[flag] = args[i + 1]
            del args[i:i + 2]
    if len(args) != 1 or args[0].startswith("--"):
        sys.exit(__doc__)
    build(args[0], local["--local-font"], local["--local-three"])

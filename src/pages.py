"""Institutional pages on the stable division routes. Learning content is released separately."""
from html import escape
from pathlib import Path
from string import Template

import data
from diagram import figure

TEMPLATE = Template(Path(__file__).with_name('shell.html').read_text())
NEXT = '<span aria-hidden="true">→</span>'
ICONS = {
    'academy':'<path d="M4 7q8-3 12 1 5-4 12-1v18q-7-3-12 1-4-4-12-1zM16 8v18"/>',
    'research':'<circle cx="13" cy="13" r="8"/><path d="m19 19 9 9M8 14l3-3 3 2 4-5"/>',
    'blueprints':'<path d="m3 10 13-7 13 7-13 7zM3 16l13 7 13-7M3 22l13 7 13-7"/>',
    'library':'<path d="M5 6h5v21H5zM13 4h5v23h-5zM20 8l5-1 4 19-5 1z"/>',
    'build-log':'<path d="M6 4h18l3 3v21H6zM11 11h12M11 16h8M11 21h10"/>',
    'certification':'<circle cx="16" cy="12" r="8"/><path d="m11 18-2 11 7-4 7 4-2-11m-9-6 3 3 5-6"/>',
}
def icon(key):
    return f'<svg aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">{ICONS[key]}</svg>'

def shell(path,title,description,body):
    prefix='../'*(len(Path(path).parts)-1)
    def links(rows):
        out=[]
        for key,name,*_ in rows:
            current=' aria-current="page"' if path==f'{key}/index.html' else ''
            out.append(f'<a href="{prefix}{key}/index.html"{current}>{escape(name if key!="library" else "Library")}</a>')
        out.append(f'<a href="{prefix}es/index.html" hreflang="es" lang="es">Español</a>')
        return ''.join(out)
    return TEMPLATE.substitute(title=escape(title),description=escape(description,quote=True),prefix=prefix,
            nav=links(data.DIVISIONS[:5]),mobile_nav=links(data.DIVISIONS),email=data.CONTACT['email'],body=body)

def home():
    cards=''.join(f'<a class="division" href="{key}/index.html"><span class="icon">{icon(key)}</span>'
                  f'<h3>{escape(name)}</h3><p>{escape(desc)}</p><span class="card-arrow" aria-hidden="true"><svg aria-hidden="true" width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 13 13 3M4 3h9v9"/></svg></span></a>'
                  for key,name,desc,*_ in data.DIVISIONS)
    headline=escape(data.HEADLINE).replace('pattern','<em>pattern</em>')
    return f'''<section class="wrap hero"><div class="hero-copy">
    <p class="eyebrow"><i></i> Independent education &amp; research</p>
    <h1>{headline}</h1><p class="lede">Understand how businesses work, what their records can tell you, and how to make a better-informed decision.</p>
    <div class="actions"><a class="primary" href="academy/index.html">Explore the Academy {NEXT}</a>
    <a class="text-link" href="#divisions">Browse divisions <span aria-hidden="true">↓</span></a></div></div>
    {figure()}</section>
    <section class="directory" id="divisions"><div class="wrap"><div class="section-head"><div><p class="eyebrow"><i></i> The divisions</p><h2>Explore the institute<span>.</span></h2></div>
    <p>Six ways to study a business, from its underlying ideas to the systems that put them to work.</p></div>
    <div class="cards">{cards}</div></div></section>
    <section class="wrap purpose"><p class="eyebrow"><i></i> Our purpose</p><div>
    <h2>From doing the work to understanding it.</h2><p>Running a business means making decisions with the information at hand. Studying it means asking where that information came from, what it leaves out, and what might change your mind. Impact Business Research brings those questions together.</p>
    <a class="text-link" href="research/index.html">Explore our research approach {NEXT}</a></div></section>'''

def division(row):
    key,name,desc,lead,questions,scope,status=row
    items=''.join(f'<li>{escape(q)}</li>' for q in questions)
    action=f'<a class="primary" href="../index.html#model">Explore the illustration {NEXT}</a>' if key=='academy' else ''
    return f'''<section class="wrap interior"><a class="back" href="../index.html#divisions">← All divisions</a>
    <div class="spread"><article><div class="icon">{icon(key)}</div><h1>{escape(name)}<span>.</span></h1>
    <p class="lead">{escape(lead)}</p><h2>What this division covers</h2><p>{escape(scope)}</p>
    <h2>Current availability</h2><p>{escape(status)}</p>{action}</article>
    <aside><h2>Questions to consider</h2><ul>{items}</ul></aside></div></section>'''

def render_all(media=None, transferred=()):
    media = media or {}
    pages={'index.html':shell('index.html','Impact Business Research','Independent education and research on how businesses work.',home())}
    for row in data.DIVISIONS:
        key,name,desc,*_=row
        path=f'{key}/index.html'
        if path in transferred:
            continue
        pages[path]=shell(path,f'{name} · Impact Business Research',desc,division(row)+media.get(key,''))
    path='privacy/index.html'
    pages[path]=shell(path,'Privacy · Impact Business Research','How this edition handles visitor information.',
            '<article class="wrap interior prose"><a class="back" href="../index.html">← Home</a><h1>Privacy<span>.</span></h1>'
            '<p>This edition uses no analytics, advertising, cookies or sign-in. Everything runs on your device. Fonts, scripts and diagrams load from the same site.</p>'
            '<h2>Your progress</h2><p>The Academy keeps a record of your reading and practice in this browser’s storage, on your device. It is not sent to us or to anyone else. The Academy’s progress page shows the record and lets you clear it.</p>'
            '<h2>When you visit</h2><p>The hosting provider processes ordinary connection information, including an IP address, to deliver pages. GitHub describes its handling of visitor information in its <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">privacy statement</a>.</p>'
            '<h2>Email</h2><p>The contact link opens your email application. If you send a message, your email provider transmits the address and contents you choose to include.</p></article>')
    return pages

"""Render only entries whose files and release metadata have been selected for this edition."""
from html import escape
from pathlib import PurePosixPath
from urllib.parse import urlsplit

def render(entries, included, divisions):
    blocks = {}
    for item in entries:
        if item['editorial_status'] != 'approved':
            raise ValueError('Media item requires editorial approval')
        division = item['division']
        if division not in divisions:
            raise ValueError('Unknown media division')
        def local(path):
            if path not in included:
                raise ValueError(f'Media dependency missing from edition: {path}')
            return escape('../' + path, quote=True)
        def words(key):
            value = item[key]
            if not isinstance(value,str) or not value.strip():
                raise ValueError(f'Missing media field: {key}')
            return escape(value)
        def link(ref):
            target = ref['url']
            url = urlsplit(target)
            if url.scheme == 'https' and url.netloc:
                href = escape(target, quote=True)
            else:
                href = local(target)
            return f'<a href="{href}">{escape(ref["label"])}</a>'
        if not item['objectives'] or not item['sources']:
            raise ValueError('Media needs learning objectives and sources')
        track = local(item['captions'])
        if PurePosixPath(item['captions']).suffix != '.vtt':
            raise ValueError('Captions must be WebVTT')
        objectives = ''.join(f'<li>{escape(o)}</li>' for o in item['objectives'])
        related = ' · '.join(link(r) for r in item['related'])
        sources = ', '.join(link(r) for r in item['sources'])
        panel = (f'<section class="wrap media"><h2>{words("title")}</h2><p>Version {words("version")} · {words("duration")}</p>'
                 f'<video controls preload="none" aria-label="{words("title")}" poster="{local(item["thumbnail"])}">'
                 f'<source src="{local(item["video"])}"><track kind="captions" srclang="en" label="English" src="{track}" default></video>'
                 f'<p><a href="{local(item["transcript"])}">Read the transcript</a></p><h3>Learning objectives</h3>'
                 f'<ul>{objectives}</ul><p>Sources · {sources}</p>')
        if related:
            panel += f'<p>Related resources · {related}</p>'
        blocks[division] = blocks.get(division,'') + panel + '</section>'
    return blocks

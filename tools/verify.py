"""Verify the complete source inventory, artifact hashes, relative links and local assets."""
import argparse
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
import posixpath
import re
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links, self.ids = [], set()
    def handle_starttag(self, tag, attrs):
        attrs=dict(attrs)
        if 'id' in attrs:
            if attrs['id'] in self.ids:
                raise ValueError('Duplicate id ' + attrs['id'])
            self.ids.add(attrs['id'])
        for attr in ('src','href','poster','action'):
            if attr in attrs:
                self.links.append((tag,attr,attrs[attr]))
        if tag in ('iframe','object','embed') or any(k.startswith('on') for k in attrs):
            raise ValueError('Unexpected active content')

def inventory(folder, ignore_git=False):
    found={}
    for p in sorted(folder.rglob('*')):
        rel=p.relative_to(folder)
        if ignore_git and rel.parts[0]=='.git':
            continue
        if p.is_symlink():
            raise ValueError(f'Symbolic link: {rel}')
        if p.is_file():
            found[rel.as_posix()]=hashlib.sha256(p.read_bytes()).hexdigest()
    return found

def check_paths(expected,actual,label):
    if set(expected)!=set(actual):
        raise ValueError(f'{label} inventory differs: {sorted(set(expected)^set(actual))}')

def verify(folder, artifact_lock=True):
    config=json.loads((ROOT/'release.json').read_text())
    sources=json.loads((ROOT/'source-files.json').read_text())
    sources += ['src/publications/'+n for n in config['transfers']]
    check_paths(sources,inventory(ROOT,True),'source')
    actual=inventory(folder)
    check_paths(config['pages']+config['assets']+list(config['transfers']),actual,'artifact')
    if artifact_lock and actual != json.loads((ROOT/'artifact-lock.json').read_text()):
        raise ValueError('Built bytes differ from the reviewed artifact lock')
    pages={}
    for name in actual:
        if name.endswith('.html'):
            page=Page()
            html=(folder/name).read_text()
            if re.search(r'private (?:preview|proposal)(?: item)?: not for release',html,re.I):
                raise ValueError(f'Preview marker in {name}')
            page.feed(html)
            pages[name]=page
    def link(name,tag,attr,ref):
        url=urlsplit(ref)
        if url.scheme or url.netloc:
            if tag=='a' and attr=='href' and url.scheme in ('https','mailto'):
                return
            raise ValueError(f'Non-local asset or unsupported URL: {name} -> {ref}')
        if ref.startswith(('/','\\')) or '\\' in ref:
            raise ValueError(f'Non-relative reference: {name} -> {ref}')
        target=posixpath.normpath(posixpath.join(posixpath.dirname(name),unquote(url.path))) if url.path else name
        if url.path.endswith('/'):
            target=posixpath.join(target,'index.html')
        if target not in actual or (url.fragment and target in pages and unquote(url.fragment) not in pages[target].ids):
            raise ValueError(f'Missing destination: {name} -> {ref}')
    for name,page in pages.items():
        for tag,attr,ref in page.links:
            link(name,tag,attr,ref)
    # Search results are assembled in the browser, outside the HTML parser above.
    catalog = (folder / 'assets/catalog.js').read_text().partition('const impactCatalog = ')[2]
    records = json.loads(catalog.strip().rstrip(';'))
    seen = set()
    for site, kind, title, summary, ref, terms in records:
        if (site, ref) in seen or not title or site not in (0, 1, 2):
            raise ValueError(f'Invalid search entry: {title} -> {ref}')
        if not re.fullmatch(r'[a-zA-Z0-9_./#-]+', ref) or ref.startswith('/') or '..' in ref:
            raise ValueError(f'Invalid search path: {ref}')
        seen.add((site, ref))
        if site == 0:
            link('index.html', 'a', 'href', ref)
    for name in actual:
        if name.endswith('.css'):
            css=(folder/name).read_text()
            if '@import' in css:
                raise ValueError('Use explicit, local stylesheets')
            for ref in re.findall(r'url\(\s*["\']?([^"\')]+)["\']?\s*\)',css):
                link(name,'style','src',ref)
    return actual

def fingerprint(files):
    return hashlib.sha256(''.join(f'{digest}  {path}\n' for path,digest in sorted(files.items())).encode()).hexdigest()

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder',type=Path)
    parser.add_argument('--write-lock',action='store_true',help='record a new candidate for review')
    args=parser.parse_args()
    files=verify(args.folder,not args.write_lock)
    if args.write_lock:
        (ROOT/'artifact-lock.json').write_text(json.dumps(files,indent=2,sort_keys=True)+'\n')
    print(fingerprint(files))

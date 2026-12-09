#!/usr/bin/env python3
"""Find the places where an only-in block changes the HTML structure of a page.

A block shortcode (alert, warning) nested in {{% only-in %}} can end a list early, and an inline
only-in nested in another shortcode loses its leading space. The text stays the same, so a text
diff misses it. This script compares two builds of the same doc set: one from the content as it
is, and one from a copy where the only-in blocks are resolved in the Markdown source (kept for the
product, deleted for the others). Every structural difference is a layout break.

    python3 themes/docsy-axoflow/scripts/check_only_in_layout.py prepare WORK [--product Axoflow]
    hugo --contentDir WORK/content-actual -d WORK/public-actual --logLevel error
    hugo --contentDir WORK/content-expected -d WORK/public-expected --logLevel error
    python3 themes/docsy-axoflow/scripts/check_only_in_layout.py diff WORK [PAGE_PATH ...]

PAGE_PATH limits the report to pages under these paths, for example data-management/processing.
Run hugo bare from the repo root (no env prefix, redirect, or cd), so the sandbox exclusion of
hugo matches. Files the sandbox can't read are left out of both copies; add a stub page for one
if the build fails with REF_NOT_FOUND.
"""
import argparse
import difflib
import html.parser
import pathlib
import re
import sys

ONLY_IN = re.compile(
    r'\{\{([%<])-? *only-in +"([^"]*)" *-?[%>]\}\}'
    r'((?:(?!\{\{[%<]-? *only-in ).)*?)'  # innermost block first: no nested opening tag
    r'\{\{[%<]-? */only-in *-?[%>]\}\}', re.S)
VOID = {'img', 'br', 'hr', 'source', 'wbr', 'input', 'meta', 'link'}


def resolve(text, product):
    def rep(m):
        products = [p.strip().lower() for p in m.group(2).split(',')]
        return m.group(3) if product.lower() in products else ''

    while True:
        new = ONLY_IN.sub(rep, text)
        if new == text:
            return new
        text = new


def prepare(work, product):
    src = pathlib.Path('content')
    for name, strip in (('content-actual', False), ('content-expected', True)):
        dst = work / name
        for f in src.rglob('*'):
            out = dst / f.relative_to(src)
            try:
                if f.is_dir():
                    out.mkdir(parents=True, exist_ok=True)
                    continue
                data = f.read_bytes()
            except PermissionError:
                print('skipped (no permission):', f, file=sys.stderr)
                continue
            out.parent.mkdir(parents=True, exist_ok=True)
            if strip and f.suffix == '.md':
                text = resolve(data.decode(), product)
                if re.search(r'\{\{[%<]-? */?only-in', text):
                    print('unmatched only-in tag:', f, file=sys.stderr)
                data = text.encode()
            out.write_bytes(data)


class Skeleton(html.parser.HTMLParser):
    """The tags and text of the article (td-content div), one item per line."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.depth = 0
        self.out = []
        self.text = []

    def flush(self):
        t = ' '.join(''.join(self.text).split())
        if t:
            self.out.append('  "' + t[:70] + '"')
        self.text = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if not self.depth:
            if tag == 'div' and 'td-content' in (a.get('class') or '').split():
                self.depth = 1
            return
        if tag == 'div':
            self.depth += 1
        if tag in VOID:
            return
        self.flush()
        cls = a.get('class') or ''
        self.out.append('<%s%s>' % (tag, ' .' + cls if tag == 'div' and cls else ''))

    def handle_endtag(self, tag):
        if not self.depth or tag in VOID:
            return
        if tag == 'div':
            self.depth -= 1
            if not self.depth:
                return
        self.flush()
        self.out.append('</%s>' % tag)

    def handle_data(self, d):
        if self.depth:
            self.text.append(d)


def skeleton(path):
    s = Skeleton()
    s.feed(path.read_text(errors='ignore'))
    s.flush()
    return s.out


def diff(work, prefixes):
    actual, expected = work / 'public-actual', work / 'public-expected'
    found = 0
    for f in sorted(expected.rglob('index.html')):
        rel = f.relative_to(expected)
        if prefixes and not any(str(rel).startswith(p.strip('/')) for p in prefixes):
            continue
        g = actual / rel
        if not g.exists():
            continue
        a, e = skeleton(g), skeleton(f)
        if a == e:
            continue
        found += 1
        print('==', rel.parent)
        for line in difflib.unified_diff(e, a, 'expected', 'actual', n=2, lineterm=''):
            print('   ', line)
    print('pages with structural differences:', found)
    return 1 if found else 0


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest='cmd', required=True)
    p = sub.add_parser('prepare')
    p.add_argument('work', type=pathlib.Path)
    p.add_argument('--product', default='Axoflow')
    d = sub.add_parser('diff')
    d.add_argument('work', type=pathlib.Path)
    d.add_argument('pages', nargs='*')
    args = ap.parse_args()
    if args.cmd == 'prepare':
        prepare(args.work, args.product)
        return 0
    return diff(args.work, args.pages)


if __name__ == '__main__':
    sys.exit(main())

"""A very small HTML tree for the tests: enough to find elements by id and read their text."""
from html.parser import HTMLParser

VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}


class Node:
    def __init__(self, tag, attrs, parent=None):
        self.tag, self.attrs, self.parent = tag, dict(attrs), parent
        self.children = []   # Node or str

    def walk(self):
        for child in self.children:
            if isinstance(child, Node):
                yield child
                yield from child.walk()

    def find_all(self, test):
        return [n for n in self.walk() if test(n)]

    def by_id(self, ident):
        found = self.find_all(lambda n: n.attrs.get("id") == ident)
        return found[0] if found else None

    def tagged(self, tag):
        return self.find_all(lambda n: n.tag == tag)

    def classed(self, name):
        return self.find_all(lambda n: name in (n.attrs.get("class") or "").split())

    def text(self):
        """Visible text: scripts and styles left out, whitespace collapsed."""
        out = []

        def collect(node):
            for child in node.children:
                if isinstance(child, str):
                    out.append(child)
                elif child.tag not in ("script", "style", "title", "desc"):
                    collect(child)
                    out.append(" ")

        collect(self)
        return " ".join("".join(out).split())


class _Builder(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node("#root", {})
        self.at = self.root

    def handle_starttag(self, tag, attrs):
        node = Node(tag, attrs, self.at)
        self.at.children.append(node)
        if tag not in VOID:
            self.at = node

    def handle_startendtag(self, tag, attrs):
        self.at.children.append(Node(tag, attrs, self.at))

    def handle_endtag(self, tag):
        node = self.at
        while node is not self.root and node.tag != tag:
            node = node.parent
        if node is not self.root:
            self.at = node.parent

    def handle_data(self, data):
        self.at.children.append(data)


def parse(page):
    builder = _Builder()
    builder.feed(page)
    builder.close()
    return builder.root

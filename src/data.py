"""Content for the Impact Business Research page.

Edit this file to change wording, then rebuild. Layout lives in shell.html and the hero's motion in
hero.js. The reasoning behind the wording is kept in the owner's private documents, not in this
public repository.

All of the wording here is a draft until the owner approves it.
"""

# The page's own address. Empty until the owner chooses where the site is published.
SITE_URL = ""

# The sister sites.
SOLUTIONS_URL = "https://lasting-oasis.github.io/impact-business-solutions/"
NETWORK_URL = "https://lasting-oasis.github.io/ImpactBusinessNetwork/"

# Public contact details. Only values the owner has approved go here; never a guess.
# While both are empty the footer shows CONTACT_PENDING instead. The email was approved on 6 December 2026.
CONTACT = {"phone": "", "email": "impactbusinessresearch07@gmail.com"}
CONTACT_PENDING = "[OFFICIAL IBR CONTACT: not yet approved]"

# The tag above the headline. It comes off only when the owner approves publishing.
PREVIEW_TAG = "Preview · not published"

NAV = [
    ("layers", "Learn"),
    ("paths", "Paths"),
    ("certify", "Certification"),
    ("log", "How we built Impact"),
]
HEAD_BUTTON = "Start learning"

HEADLINE = "Find the pattern behind the business."
LEDE = ("A business exists to create something and carry it out. Learn how it works, make it formal, "
        "measure it, then let machines run what works.")
HERO_BUTTONS = [("layers", "Start with Foundations", "y"), ("paths", "See the learning paths", "w")]

# The hero: a small neural network that reads a business's records.
ILLUSTRATION = "Illustration, not real data"
RUN_AGAIN = "Run again"
INPUTS = ["Operations", "Marketing", "Accounting", "Finance", "Plans"]
COLUMNS = ["Inputs", "Hidden layers", "Output"]
LEGEND = [
    ("in", "Inputs: your records"),
    ("hid", "Hidden layers: finding the pattern"),
    ("sig", "Signal"),
    ("out", "Output: the next move"),
]
MISSING = "no record"
STATUS = {
    "reading": "reading the records",
    "thinking": "thinking",
    "found": "answer found",
    "fizzled": "not enough to go on",
}
WAITING = "Waiting for inputs…"
NO_RUNS = "Run each stage to compare the answers."

# The four stages. x is each input's strength, in the order of INPUTS; None means not written down.
# kind sets the weights: mixed, even, sharp (a few strong paths) or high. travel is how long a signal
# takes along one link, step the gap between inputs lighting up, and charge how long the output charges,
# all in twentieths of a second. waves is how many rings the output sends through the dot field, and
# amp how high they rise; a stage with no waves does not fire.
STAGES = [
    {"label": "1 · Informal", "title": "Informal: few records",
     "text": "Only two of the five functions are written down. The network has too little to go on, "
             "so it cannot reach an answer.",
     "x": [0.7, None, 0.45, None, None], "kind": "mixed", "seed": 7, "travel": 16, "step": 3, "charge": 40,
     "waves": 0, "amp": 0, "answer": "Not enough data yet"},
    {"label": "2 · Formal", "title": "Formal: everything recorded",
     "text": "Every function is written down the same way. The network reads all of it and gives a steady answer.",
     "x": [0.6, 0.6, 0.6, 0.6, 0.6], "kind": "even", "seed": 19, "travel": 16, "step": 3, "charge": 36,
     "waves": 3, "amp": 0.42, "answer": "Keep the process steady"},
    {"label": "3 · Measured", "title": "Measured: the strong paths show",
     "text": "Tests show which inputs matter most. Those paths carry the signal, and the answer gets sharper.",
     "x": [0.95, 0.55, 0.85, 0.7, 0.6], "kind": "sharp", "seed": 31, "travel": 15, "step": 3, "charge": 36,
     "waves": 4, "amp": 0.6, "answer": "Test B wins. Keep it."},
    {"label": "4 · Automated", "title": "Automated: it runs by itself",
     "text": "Records flow in on their own, the network runs fast, and the answer is put to work automatically.",
     "x": [1, 1, 1, 1, 1], "kind": "high", "seed": 43, "travel": 9, "step": 1, "charge": 24,
     "waves": 6, "amp": 0.8, "answer": "Automate what works"},
]
FIRST_STAGE = 2   # the stage the hero opens on

# Four layers, one direction. (number, name, header style, line, detail, pointer to a sister site or "")
LAYERS_HEAD = "Four layers, one direction"
LAYERS_LEDE = ("From informal habits to formal systems, from linear growth to exponential growth. "
               "Each layer builds on the one before it.")
LAYERS = [
    ("1", "Foundations", "ink", "What a business is for.",
     "Creating a product or service and carrying it out. Why net income or loss comes from customers. "
     "How and why to sell. Going from informal to formal.", ""),
    ("2", "Functions", "pop", "The parts every business runs.",
     "Operations, marketing, accounting, finance and planning, as practical guides you can use this week.",
     "Done for you: Impact Business Solutions"),
    ("3", "Systems", "pen", "Turn each function into a system.",
     "Plan, website, Discord, socials and automations that record what happens, so you can test strategies "
     "and keep what works.",
     "Built for you: Growing and Run at Impact Business Network"),
    ("4", "Certification", "sheet", "Prove you can deliver it.",
     "Checks for network members who want to deliver a service to their own customers instead of "
     "subcontracting it.", ""),
]

# Learning paths. (name, layer, layer style, chips, state chip, line, featured)
PATHS_HEAD = "Learning paths"
PATHS_LEDE = "Short guides in order, each one ending with what to do next."
PATHS = [
    ("Open for business", "Functions", "pop", ["6 guides"], "First release candidate",
     "The first steps to get a small business running properly, from the basics through to setting your prices.",
     True),
    ("The business of business", "Foundations", "ink", [], "Being written",
     "What a business is, how and why to sell, and how informal practices become formal systems.", False),
    ("From habit to system", "Systems", "pen", [], "Planned",
     "Record what you do, test a strategy against it, and hand the repeatable parts to automation.", False),
]
PATH_START = "Start this path →"
PATHS_ALL = "Browse all guides by layer →"

# Learn it, or have it done.
CERTIFY_HEAD = "Learn it, or have it done"
CERTIFY_LEDE = "Network members can sell services under their own name. For each service they choose:"
CHOICES = [
    ("Deliver it yourself.", "Study the guides here, pass that service's checks, and do the work for your own customers."),
    ("Subcontract it.", "Sell it to your customers and Impact Business Solutions does the work behind the scenes."),
]

# How we built Impact.
LOG_HEAD = "How we built Impact"
LOG_TEXT = ("We record how we build our own businesses, with low resources and a lot of automation, and publish "
            "it here. Every method is tried inside Impact before we teach it.")
LOG_BUTTON = "Read the build log"

# The footer.
FAMILY_HEAD = "The Impact family"
FAMILY = [
    ("ibs", "Impact Business Solutions", "We do the work.", SOLUTIONS_URL),
    ("ibn", "Impact Business Network", "Members, referrals and community.", NETWORK_URL),
    ("ibr", "Impact Business Research", "You are here. Learn the method.", "#top"),
]

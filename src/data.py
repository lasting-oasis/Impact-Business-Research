"""Public edition settings. The division routes match the full static site."""

CONTACT = {"email": "impactbusinessresearch07@gmail.com"}
SITE_URL = "https://lasting-oasis.github.io/Impact-Business-Research/"
SIBLING_URLS = {
    "solutions": "https://lasting-oasis.github.io/impact-business-solutions/",
    "network": "https://lasting-oasis.github.io/ImpactBusinessNetwork/",
}
HEADLINE = "Find the pattern behind the business."
INPUTS = ["Operations", "Marketing", "Accounting", "Finance", "Plans"]
# The four diagram states and the initial selection follow the original site.
STAGES = [
    ("Informal", "A few observations", "A shop owner remembers which orders ran late. With only a few notes, it is hard to tell whether the delays have anything in common."),
    ("Formal", "A consistent record", "The shop records the order time and handover time for each job. The owner can now describe the same part of the process across orders."),
    ("Measured", "A pattern emerges", "The owner compares promised and actual handover times. Repeated delays suggest a question to investigate: where do orders wait?"),
    ("Automated", "A routine with oversight", "A reminder flags orders nearing handover. The owner still checks missed cases and decides whether the reminder helps."),
]
FIRST_STAGE = 2

# id, display name, directory description, lead, questions, scope, current availability.
DIVISIONS = [
    ("academy", "Academy", "Learn how the parts of a business fit together.",
     "A business decision often touches more than one discipline. The Academy connects the idea you are learning to the work it helps you do.",
     ["What does the customer receive?", "Which activities make that possible?", "What record would help you check your understanding?"],
     "Learning paths bring related ideas together. Practice and business labs are being developed to help readers reason through unfamiliar decisions.",
     "The four-stage illustration is available to explore. Courses and practice records are still in development."),
    ("research", "Research", "Examine business questions through evidence.",
     "A finding starts with a question that evidence could answer. IBR’s research division examines how businesses work and how far a claim can travel beyond its original setting.",
     ["What question was investigated?", "Which observations support the conclusion?", "What other explanation fits the evidence?"],
     "Research publications will set out their methods, sources and limitations so readers can judge the conclusions for themselves.",
     "The first research publications are under development."),
    ("blueprints", "Blueprints", "Trace the structure of a working business system.",
     "A Blueprint explains how a business system fits together, from the information it needs to the person responsible for checking the result.",
     ["What enters the system?", "Where does responsibility change hands?", "How would someone notice a missed step?"],
     "Blueprints are designed to connect processes, information, responsibilities and checks in one account of how the work gets done.",
     "Blueprints are in development."),
    ("library", "Resource Library", "Find the tools behind a business decision.",
     "A useful worksheet makes its assumptions visible. The Resource Library is being developed for practical tools that readers can inspect, adapt and use alongside the ideas that explain them.",
     ["What decision is this tool designed to support?", "Which inputs does it need?", "Where might its assumptions break down?"],
     "Each published entry will identify its version, instructions, sources and limitations alongside the downloadable resource.",
     "There are currently no downloads in the public collection."),
    ("build-log", "Build Log", "Follow the decisions behind a business system.",
     "The Build Log is a place for accounts of how a business system took shape, including what prompted a change and what happened when it was tried.",
     ["What problem led to the change?", "How was the change tested?", "What evidence would justify keeping it?"],
     "An entry will distinguish what its authors observed from what they expected. Each account will explain the setting so readers can judge its relevance.",
     "The first public entries are in development."),
    ("certification", "Certification", "Explore the concept of demonstrated competence.",
     "IBR is exploring what credible evidence of business understanding could look like. Certification is a concept under consideration.",
     ["What would the learner need to demonstrate?", "How could that work be judged fairly?", "What could a reader infer from the result?"],
     "The concept centers on applying knowledge and explaining decisions. Its design and assessment requirements are still open.",
     "IBR does not currently offer certification, examinations or enrollment."),
]

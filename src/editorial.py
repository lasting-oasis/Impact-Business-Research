"""Edition copy for imported HTML. The archived inputs and learning engine stay intact."""

FAMILY = {
    'Professional services: systems built and delivered for you.':
        'Paid services for small businesses. Compare scope and starter prices.',
    'Automation and AI workflows. Its automation services are in development.':
        'Free business listings and local referrals. Managed workflows are optional.',
    'You are here. Education and research.':
        'Lessons, tools and open questions. No purchase or membership required.',
    'Servicios profesionales: sistemas construidos y entregados para usted.':
        'Servicios de pago para pequeños negocios. Compare el alcance y los precios iniciales.',
    'Automatización y flujos de trabajo con IA. Sus servicios de automatización están en desarrollo.':
        'Directorio gratuito y referidos locales. La gestión de tareas es opcional.',
    'Usted está aquí. Educación e investigación.':
        'Lecciones, herramientas y preguntas abiertas. No se requiere comprar ni ser miembro.',
}

TITLES = {
    'Write a quote that prevents arguments': 'Write a quote that makes the scope clear',
    'Escriba una cotización que evite discusiones': 'Escriba una cotización que aclare el alcance del trabajo',
}

READER_TEST = """<h2 id="reader-test">Proposed reader test · No results yet</h2>
<p>Can a reader explain <a href="../index.html#pricing">Rosa’s $162 quote</a>? Give five first-time owners the exercise. Ask them to explain the $126 cost, $157.50 target and $162 quote without hints. Ask permission before recording any responses.</p>
<p>Note the steps each reader misses and how long it takes. Report the method, counts, limits and edits, including changes that did not help. This could identify confusing wording. A claim about business results would require separate evidence.</p>
<p><a href="../research/index.html#q1">Read the pricing question</a> · <a href="../research/index.html#kinds-of-evidence-and-how-they-are-labeled">Check the evidence labels</a></p>
"""

PAGES = {
    'academy/index.html': {
        'In this edition, 48 of\n48 guides and 48 of 48 lessons are ready.':
            'The Research edition has 48 guides and a 12-lesson foundation course.',
        '<p class="phead-sum">Structured business education in three forms (conceptual, applied and investigative), organized by discipline, by objective and by learning path. Enter where your need is.':
            '<p class="phead-sum">Choose a task from 48 guides, follow a learning path or start the 12-lesson foundation course. '
            '<a href="../index.html#practice">Try a business decision</a> with Rosa or Kofi.',
    },
    'es/academy/index.html': {
        'En esta edición, 48 de 48 guías y 48 de 48 lecciones están listas.':
            'La edición de Research ofrece 48 guías y un curso básico de 12 lecciones.',
    },
    'blueprints/financial-system.html': {
        'a quote of $162, and (price − cost) ÷ price = 0.20.':
            'and a rounded quote of $162. Check the margin before fees using ($157.50 − $126) ÷ $157.50 = 0.20.',
    },
    'es/blueprints/financial-system.html': {
        'una cotización de $162 y (precio − costo) ÷ precio = 0.20.':
            'y una cotización redondeada de $162. Compruebe el margen antes de la comisión con ($157.50 − $126) ÷ $157.50 = 0.20.',
    },
    'build-log/index.html': {
        'Impact is three organizations built with limited resources: one teaches, one delivers professional services, one develops automation.':
            'Research publishes lessons and tools. Solutions offers paid services. Network connects local businesses through listings and referrals.',
        '<h2 id="entries">Entries</h2>': READER_TEST + '<h2 id="entries">Entries</h2>',
    },
    'es/build-log/index.html': {
        'Impact son tres organizaciones construidas con recursos limitados: una enseña, una presta servicios profesionales y una desarrolla automatización.':
            'Research publica lecciones y herramientas. Solutions ofrece servicios de pago. Network conecta a negocios locales mediante un directorio y referidos.',
    },
    'es/index.html': {
        'Automatización y flujos de trabajo de IA.': 'Directorio gratuito de negocios y referidos locales.',
        '¿Implementa, mantiene u opera la automatización para un cliente?': '¿Conecta a negocios que pueden trabajar juntos?',
        'Automatiza los recordatorios, las confirmaciones y el seguimiento.': 'Permite encontrar a un especialista para la parte del trabajo que usted no realiza.',
    },
}

EXAMPLES = {
    'academy/guides/price-a-job.html': ('pricing', 'Change Rosa’s billable hours'),
    'academy/guides/quote-template.html': ('intro', 'Check what the quote excludes'),
    'academy/guides/invoices-that-get-paid.html': ('payment', 'Decide whether to send a reminder'),
}


def edit(name, raw):
    if not name.endswith('.html'):
        return raw
    main, separator, footer = raw.decode('utf-8').partition('<footer class="foot">')
    for before, after in FAMILY.items():
        footer = footer.replace(before, after)
    for before, after in TITLES.items():
        main = main.replace(before, after)
    changes = PAGES.get(name, {}).copy()
    if name in EXAMPLES:
        fragment, action = EXAMPLES[name]
        heading = '<h2 id="worked-example">Worked example</h2>'
        changes[heading] = (heading + '\n<p>Fictional example · No human or professional review. '
                            '<a href="#prov-h">Source and revision history</a> · '
                            f'<a href="../../index.html#{fragment}">{action}</a></p>')
    for before, after in changes.items():
        if main.count(before) != 1:
            raise ValueError(f'Recheck editorial source in {name}: {before}')
        main = main.replace(before, after)
    return (main + separator + footer).encode('utf-8')

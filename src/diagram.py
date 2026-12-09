"""Draw the four illustrative networks as accessible, dependency-free static figures."""
from math import exp
from html import escape
from data import FIRST_STAGE, STAGES

def point(x, y, stage):
    # An isometric sheet with two crests. Height is a drawing coordinate only.
    scale = [0.15, 0.42, 1.0, 0.79][stage]
    lift = scale * (84 * exp(-((x - .15)**2 * 7 + (y + .03)**2 * 6))
                    + 39 * exp(-((x + .54)**2 * 14 + (y + .45)**2 * 12)))
    return (274 + 124*x + 93*y, 179 + 32*x - 45*y - lift)

def coords(p):
    return f"{p[0]:.1f},{p[1]:.1f}"

def mesh(stage):
    corners = [point(x,y,stage) for x,y in [(-1,-1),(-1,1),(1,1),(1,-1)]]
    parts = [f'<svg viewBox="0 0 550 265" aria-hidden="true" focusable="false" class="mesh">']
    # Horizontal reference plane and its vertical projection marks.
    floor = [(x,y+19) for x,y in corners]
    parts.append(f'<polygon points="{" ".join(map(coords,floor))}" fill="none" stroke="#52628d" stroke-dasharray="3 5"/>')
    for a,b in zip(corners,floor):
        parts.append(f'<path d="M{coords(a)} L{coords(b)}" stroke="#8694b8"/>')
    steps = 25
    for k in range(steps+1):
        val = -1 + 2*k/steps
        for cross in (False,True):
            pts = [point(t,val,stage) if cross else point(val,t,stage)
                   for t in [-1+2*j/56 for j in range(57)]]
            parts.append(f'<polyline points="{" ".join(map(coords,pts))}" fill="none" stroke="{("#abbfff" if cross else "#7796e0")}" stroke-width="{(".95" if k%5==0 else ".67")}"/>')
    inputs = [(-.92,-.69),(-.88,.04),(-.76,.77),(-.28,.9),(.05,.81)]
    hidden = [(-.4,-.45),(-.16,.2),(.12,.49)]
    second = [(.09,-.26),(.42,.05)]
    output = (.8,-.43)
    active = [0,2] if stage == 0 else list(range(5))
    for i in active:
        for h in (hidden[i%3],hidden[(i+1)%3]):
            parts.append(segment(inputs[i],h,stage))
    for i,a in enumerate(hidden):
        for b in (second if stage>0 else [second[i%2]]):
            parts.append(segment(a,b,stage))
    for a in second:
        parts.append(segment(a,output,stage, stage==0))
    for a in hidden+second:
        x,y=point(*a,stage)
        parts.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="3" fill="#f7e76e" stroke="#203460"/>')
    for i,a in enumerate(inputs):
        x,y=point(*a,stage)
        parts.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="3.2" fill="{("#f7e76e" if i in active else "#5c6e91")}"/>')
    x,y=point(*output,stage)
    parts.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="8" fill="none" stroke="#f7e76e"/><circle cx="{x:.1f}" cy="{y:.1f}" r="3.7" fill="#f7e76e"/>')
    for a,xx,yy,label in [(inputs[0],60,78,'RECORDS'),(hidden[1],240,38,'PATTERN'),(output,416,84,'DECISION')]:
        x,y=point(*a,stage)
        parts.append(f'<path d="M{x:.1f},{y-6:.1f} V{yy+7} H{xx}" fill="none" stroke="#a9b6d3" stroke-dasharray="2 3"/>'
                     f'<text x="{xx}" y="{yy}" fill="#e4eaff" font-family="monospace" font-size="11" letter-spacing="1.2">{escape(label)}</text>')
    return ''.join(parts)+'</svg>'

def segment(a,b,stage,dashed=False):
    first,second=point(*a,stage),point(*b,stage)
    dash=' stroke-dasharray="2 4"' if dashed else ''
    return f'<path d="M{coords(first)} L{coords(second)}" fill="none" stroke="#f5df6e" stroke-width="1.6"{dash}/>'

def figure():
    labels = []
    panels = []
    for i,(name,title,description) in enumerate(STAGES):
        selected=' checked' if i==FIRST_STAGE else ''
        labels.append(f'<input type="radio" name="stage" id="stage-{i}" value="{i}"{selected}><label for="stage-{i}">{name}</label>')
        panels.append(f'<div class="state state-{i}">{mesh(i)}<div class="readout"><strong>{escape(title)}</strong><p>{escape(description)}</p></div></div>')
    return ('<figure class="model" id="model"><figcaption><span class="plate-dot"></span>Business systems model'
            '<small>Interactive figure</small></figcaption><fieldset><legend class="sr">Choose an illustrative stage</legend>'
            + ''.join(labels) + '<div class="states">' + ''.join(panels) + '</div></fieldset>'
            '<p class="legend"><span aria-hidden="true">┄●</span>Illustration, not real data</p></figure>')

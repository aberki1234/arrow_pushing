"""Writes the owner's review sheet (HTML) for a synthesis's drafts from the files themselves plus a
notes file you write by hand:

    python review_sheet.py NOTES.json OUT.html

NOTES.json:
{ "title": "Periplanone B: reaction drafts for review",
  "paper": "W. C. Still, <i>J. Am. Chem. Soc.</i> <b>1979</b>, <i>101</i>, 2493–2495, doi:10.1021/ja00503a048",
  "intro": "<p>HTML: secondary sources used for layout, how labels were chosen.</p>",
  "decisions": ["HTML: each decision the owner must confirm (stereo questions, steps split or merged,
                 workups not drawn, anything not in the paper)", ...],
  "draftsDir": "content/drafts/master/<synthesis>",
  "challenge": "content/drafts/master/<synthesis>/challenge/<slug>.json",
  "files": [ { "slug": "...", "paperStep": "1 (2 → 3)", "where": "p 2494 left, first scheme",
               "printed": "HTML: the paper's words, quoted, with every condition it prints",
               "notes": "HTML: stereo question yes/no and the model; what is not printed",
               "paper": "optional: this file's paper, when the route spans several" }, ... ] }

Each file's section shows the label, the paper's words, the references in the file, every step's
arrows and explanation, the misconceptions and the summary, so the owner can check each against
the paper without opening JSON.
"""
import html, json, os, subprocess, sys

ROOT = subprocess.run(["git", "-C", os.path.dirname(os.path.abspath(__file__)), "rev-parse", "--show-toplevel"],
                      capture_output=True, text=True, check=True).stdout.strip()
notes = json.load(open(sys.argv[1]))
esc = html.escape


def section(entry):
    r = json.load(open(os.path.join(ROOT, notes["draftsDir"], entry["slug"] + ".json")))
    steps = []
    for s in r["steps"]:
        if s["stepKind"] == "change":
            steps.append(f"<li><i>{esc(s.get('caption', 'species change'))}</i></li>")
            continue
        tag = " <span class='tag'>stereo question</span>" if "stereoQuestion" in s else ""
        steps.append(f"<li><b>{esc(s['stepKey'])}</b>{tag}: <code>{esc(' · '.join(s['canonicalArrows']))}</code>"
                     f"<br><span class='ex'>{esc(s.get('explanationAfterStep', ''))}</span></li>")
    mis = [f"<li><code>{esc(m['arrowPattern'])}</code> ({m['severity']}): {esc(m['feedbackMessage'])}</li>"
           for st in r["stateIdToState"].values() for m in st.get("misconceptions", [])]
    prompts = [f"<li><b>{esc(sid)}</b>: {esc(st['learnerPrompt'])}<br><span class='ex'>"
               + " / ".join(esc(h) for h in st.get("hintTiers", [])) + "</span></li>"
               for sid, st in r["stateIdToState"].items() if "learnerPrompt" in st]
    arrow_steps = sum(1 for s in r["steps"] if s["stepKind"] != "change")
    return f"""<section><h2>{esc(r['title'])} <span class='step'>paper step {esc(entry['paperStep'])}</span></h2>
<p class='slug'><code>{esc(entry['slug'])}.json</code> · {esc(r.get('subtitle', ''))}</p>
<table><tr><th>Label shown</th><td><b>{esc(r['conditionsLabel'])}</b></td></tr>
<tr><th>The paper prints</th><td>{entry['printed']}</td></tr>
<tr><th>Where</th><td>{entry.get('paper', notes['paper'])}; {esc(entry['where'])}</td></tr>
<tr><th>References in file</th><td>{'<br>'.join(esc(x) for x in r['references'])}</td></tr>
<tr><th>Notes</th><td>{entry['notes']}</td></tr></table>
<details open><summary>Steps ({arrow_steps} with arrows)</summary><ol>{''.join(steps)}</ol></details>
<details><summary>Prompts and hints</summary><ul>{''.join(prompts)}</ul></details>
{'<details><summary>Misconceptions</summary><ul>' + ''.join(mis) + '</ul></details>' if mis else ''}
<details><summary>Mechanism summary</summary><p>{esc(r['mechanismSummary'])}</p></details></section>"""


challenge = json.load(open(os.path.join(ROOT, notes["challenge"])))
route = "".join(
    "".join(f"<li class='nd'>not drawn: {esc(x)}</li>" for x in s.get("notDrawnBefore", []))
    + f"<li><code>{esc(s['reactionSlug'])}</code></li>"
    + "".join(f"<li class='nd'>not drawn: {esc(x)}</li>" for x in s.get("notDrawnAfter", []))
    for s in challenge["steps"])
page = f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>{esc(notes['title'])}</title>
<style>body{{font:15px/1.5 system-ui,sans-serif;max-width:980px;margin:2rem auto;padding:0 1rem;color:#1d2433;background:#f7f6f2}}
section{{border:1px solid #ddd;border-radius:10px;padding:1rem 1.2rem;margin:1.2rem 0;background:#fff}}
h2{{margin:.2rem 0;font-size:1.2rem}} .step{{font-size:.85rem;color:#5a49d6;font-weight:600;margin-left:.5rem}}
table{{border-collapse:collapse;width:100%;margin:.5rem 0}} th{{text-align:left;vertical-align:top;width:150px;color:#555;font-weight:600;padding:.3rem .5rem .3rem 0}}
td{{padding:.3rem 0;border-bottom:1px solid #eee}} code{{font-size:.85em;background:#f4f2ff;padding:0 .2rem;border-radius:3px}}
.ex{{color:#555}} .tag{{background:#5a49d6;color:#fff;border-radius:8px;padding:0 .4rem;font-size:.75rem}} .slug{{color:#666;margin:.1rem 0}}
.q{{background:#fff8e6;border:1px solid #f0d58c}} .nd{{color:#777;list-style:circle}} li{{margin:.35rem 0}}</style></head><body>
<h1>{esc(notes['title'])}</h1>
<p>Primary source: {notes['paper']}.</p>{notes.get('intro', '')}
<section class="q"><h2>Decisions to check</h2><ol>{''.join(f'<li>{d}</li>' for d in notes['decisions'])}</ol></section>
<section><h2>The route (<code>{esc(challenge['challengeSlug'])}</code>, {len(challenge['steps'])} steps)</h2><ol>{route}</ol></section>
{''.join(section(e) for e in notes['files'])}</body></html>"""
open(sys.argv[2], "w").write(page)
print(sys.argv[2])

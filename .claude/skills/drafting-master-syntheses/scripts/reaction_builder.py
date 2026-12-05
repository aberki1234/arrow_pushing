"""Builds one reaction draft from a short spec: the engine computes every state from its arrows,
then layout, wedges, lint and the drawability check run. Import it from a per-step script:

    import sys; sys.path.insert(0, "<repo>/.claude/skills/drafting-master-syntheses/scripts")
    from reaction_builder import Synthesis
    syn = Synthesis(out="content/drafts/master/<synthesis>", author="<name as in published files>",
                    paper="A. Author, J. Am. Chem. Soc., 1979, 101, 2493 (doi:...)",
                    templates="content/drafts/master/<synthesis>/templates.json")   # optional
    syn.build(meta, start_id, start_smiles, start_extra, steps)

meta:  slug, title, subtitle?, classes, label (conditionsLabel), acid?, base? (acidLabel, baseLabel:
       the acid and base the proton transfers use, shown under the scheme), roles (atomRoleToMapNumbers),
       spectators?, groups? [(label, attachment, [map numbers])], summary, refs [str],
       wedgeBonds? [(centre, neighbour)], difficultyTier? (default 3)
steps: dicts with key, to (state id), arrows | added (+ removed), and optionally from, override
       (a mapped SMILES used instead of the engine's result: e.g. to mark a new double bond E/Z,
       which the engine leaves unmarked), to_extra (fields of the to-state: learnerPrompt,
       hintTiers, misconceptions, caption), explanationAfterStep, caption, stereoQuestion.
start_extra: fields of the start state (caption, learnerPrompt, hintTiers, misconceptions).
seed:  optional slug of the route's previous file in the same folder: its product's drawing is
       where this file's start state begins (see layout.py), so consecutive steps look alike.
post:  optional list of extra scripts run on the file after layout, before wedges, each a path or
       [path, argument, ...] (called as: script FILE argument ...): a per-synthesis tweak such as
       bending a chain to match the next structure.
Run with the conda environment's python (RDKit).
"""
import json, os, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = subprocess.run(["git", "-C", HERE, "rev-parse", "--show-toplevel"],
                      capture_output=True, text=True, check=True).stdout.strip()
TMP = os.path.join(os.environ["CLAUDE_JOB_DIR"], "tmp") if os.environ.get("CLAUDE_JOB_DIR") else tempfile.mkdtemp()


def in_env(cmd):
    """A shell command run in the repository with the conda environment's node first on PATH."""
    full = f"export PATH=$CONDA_PREFIX/bin:$PATH; cd {ROOT}; {cmd}"
    return subprocess.run(["conda", "run", "-n", "mech_training", "bash", "-c", full],
                          capture_output=True, text=True)


def engine(start, steps):
    """The engine's mapped SMILES after each step (arrows or species change)."""
    fd, path = tempfile.mkstemp(suffix=".json", dir=TMP)
    with os.fdopen(fd, "w") as f:
        json.dump({"start": start, "steps": steps}, f)
    result = in_env(f"npx tsx {HERE}/state_engine.ts {path}")
    lines = [l for l in result.stdout.splitlines() if l.startswith("after ")]
    if len(lines) != len(steps):
        sys.exit("engine refused a step:\n" + result.stdout + result.stderr[-3000:])
    return [l.split(": ", 1)[1] for l in lines]


def state(smiles, **extra):
    d = {"mappedSmiles": smiles, "mapNumberToCoordinates": {}, "stereoMeaning": "racemic"}
    d.update(extra)
    return d


class Synthesis:
    def __init__(self, out, author, paper, templates=None):
        self.out = os.path.join(ROOT, out)
        self.author = author
        self.paper = paper
        self.templates = os.path.join(ROOT, templates) if templates else None
        os.makedirs(self.out, exist_ok=True)

    def states_of(self, start_smiles, steps):
        engine_steps = [{"arrows": s["arrows"]} if "arrows" in s else
                        {k: v for k, v in (("added", s.get("added")), ("removed", s.get("removed", []))) if v is not None}
                        for s in steps]
        smiles, base, i = [], start_smiles, 0
        while i < len(steps):  # an override restarts the engine from the overriding SMILES
            chunk = engine(base, engine_steps[i:])
            j = next((k for k in range(i, len(steps)) if "override" in steps[k]), None)
            if j is None:
                smiles += chunk
                break
            smiles += chunk[: j - i] + [steps[j]["override"]]
            base, i = steps[j]["override"], j + 1
        return smiles

    def build(self, meta, start_id, start_smiles, start_extra, steps, post=(), seed=None):
        smiles = self.states_of(start_smiles, steps)
        states = {start_id: state(start_smiles, **start_extra)}
        out_steps, current = [], start_id
        for s, sm in zip(steps, smiles):
            states[s["to"]] = state(sm, **s.get("to_extra", {}))
            step = {"stepKey": s["key"], "stepKind": "polar" if "arrows" in s else "change",
                    "fromStateId": s.get("from", current), "toStateId": s["to"], "routePreference": "preferred"}
            if "arrows" in s: step["canonicalArrows"] = s["arrows"]
            if "added" in s: step["addedSpecies"] = s["added"]
            if s.get("removed"): step["removedFragmentMapNumbers"] = s["removed"]
            for k in ("explanationAfterStep", "caption", "stereoQuestion"):
                if k in s: step[k] = s[k]
            out_steps.append(step)
            current = s["to"]
        reaction = {"formatVersion": 1, "reactionSlug": meta["slug"], "reactionVersion": 1,
                    "previousReactionVersion": None, "title": meta["title"]}
        if "subtitle" in meta: reaction["subtitle"] = meta["subtitle"]
        reaction.update({
            "reactionClasses": meta["classes"], "difficultyTier": meta.get("difficultyTier", 3),
            "conditionsLabel": meta["label"],
            **{k: meta[m] for m, k in (("acid", "acidLabel"), ("base", "baseLabel")) if meta.get(m)},
            "dailyPuzzleEligible": False,
            "atomRoleToMapNumbers": meta["roles"], "spectatorMapNumbers": meta.get("spectators", [])})
        if "groups" in meta:
            reaction["abbreviatedGroups"] = [{"groupLabel": g, "attachmentMapNumber": a, "mapNumbers": m}
                                             for g, a, m in meta["groups"]]
        reaction.update({"startStateId": start_id, "stateIdToState": states, "steps": out_steps,
                         "mechanismSummary": meta["summary"], "references": meta["refs"],
                         "authors": [{"name": self.author, "url": None}], "licence": "CC-BY-SA-4.0"})
        path = os.path.join(self.out, meta["slug"] + ".json")
        with open(path, "w") as f:
            json.dump(reaction, f, ensure_ascii=False, indent=2)
        self.finish(path, meta.get("wedgeBonds", []), post, seed)
        for sid, st in states.items():
            print(f"  {sid}: {st['mappedSmiles']}")
        return path

    def finish(self, path, wedge_bonds=(), post=(), seed=None):
        """Layout, explicit-H placement, extra tweaks, wedges, then lint and drawability."""
        layout = [sys.executable, os.path.join(HERE, "layout.py"), path]
        if self.templates: layout += ["--templates", self.templates]
        if seed: layout += ["--seed", os.path.join(self.out, seed + ".json")]
        subprocess.run(layout, check=True)
        subprocess.run([sys.executable, os.path.join(HERE, "hplace.py"), path], check=True)
        for script in post:  # a path, or [path, argument, ...]
            command = [script] if isinstance(script, str) else list(script)
            subprocess.run([sys.executable, command[0], path, *command[1:]], check=True)
        subprocess.run([sys.executable, os.path.join(HERE, "wedges.py"), path] +
                       [f"{a}:{b}" for a, b in wedge_bonds], check=True)
        check(path)


def check(*paths):
    """The reaction linter, then the drawability check, on the given files; prints both."""
    joined = " ".join(paths)
    lint = in_env(f"npx tsx src/tooling/reactionLinting/shell/runFromShell.ts lint {joined}")
    print(lint.stdout[-4000:], lint.stderr[-2000:])
    drawable = in_env(f"npx tsx {HERE}/drawability.ts {joined}")
    print(drawable.stdout[-3000:], drawable.stderr[-2000:])
    return lint.returncode == 0 and drawable.returncode == 0

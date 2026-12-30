# DC Chillrend

A mobile-web puzzle game about keeping a data center cool. Players place racks and
cooling units on a small grid; heat spreads, badly-oriented racks inhale their
neighbours' exhaust, and efficiency is scored as PUE.

Built as a product portfolio artifact. See `docs/DECISIONS.md` for the full
decision log and `docs/adr/` for decisions that carry lock-in.

## Agent skills

### Issue tracker

Issues and specs live as GitHub issues in `dorsta123/DC-Chillrend`, managed with
the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five canonical triage roles, using the default label strings. See
`docs/agents/triage-labels.md`.

### Domain docs

Single-context: `CONTEXT.md` and `docs/adr/` at the repo root. See
`docs/agents/domain.md`.

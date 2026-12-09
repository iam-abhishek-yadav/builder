---
title: How Uber Evals 1 Million Agent Skill Invocations a Month
slug: how-uber-evals-1-million-agent-skill-invocations-a-month
topic: case-study
summary: Uber's agent skills are folders in one git repo: a short description always loaded, a body loaded when the skill runs, scripts loaded on demand. One CLI installs them onto every agent, and a blind comparison decides whether the skill still helps.
tags: ai-agents, evals, developer-tools
sourceName: Uber
sourceUrl: https://www.uber.com/in/en/blog/optimizing-ubers-agent-skills/
featured: false
---
## At a glance

- **Problem:** More than 5,000 agent skills, written by thousands of people, invoked over a million times a month across several coding agents. Nobody could tell which ones helped, what they cost, or when a model update broke them.
- **Design choice:** Keep skills in one git repo with three review tiers, install them with one CLI for every agent, load them in stages, and judge each skill by replaying real prompts with and without it.
- **Result:** In one ablation, sessions without a warehouse-query skill made six times as many tool errors and lost 87% of blind comparisons. Agents filed thousands of bug reports about skills in three months.

A skill at Uber is a folder that teaches an agent one job: open a pull request, query a metric store, draft a weekly note. The marketplace went from one skill to more than 5,000 in a year. Thousands of people have written one. Agents invoked them more than a million times in a month, across Claude Code, Codex, OpenCode, and Uber's own agent.

The folder has a `SKILL.md` with a name, a description, and the instructions, and it may hold scripts and reference files. The agent does not load all of that up front.

- The name and description, about 100 tokens, are always in context. The description is how the agent decides the skill applies.
- The body is loaded when the skill runs, and it is kept under about 500 lines.
- Scripts and references are read by the step that needs them.

Thousands of skills then cost a short description each, until one of them is chosen.

## One repository, three tiers

The store is a git repository. A skill has an owner, a review, and a history without a new service. Publishing is split so a central team is not the bottleneck and is still the bottleneck for what everyone runs.

A domain is a team's area. That team names its reviewers. One peer and a CI check ships it. A core skill is widely used, maintained by a team, and reviewed by the platform team. About 100 always-on skills are on for every new employee: pull requests, review, tool access, data, chat.

Installation is a CLI called `aifx`. `aifx plugin add` installs a group. `aifx skill add` installs one. The choice is recorded once and applied to whichever agent starts next, so switching agents does not mean reinstalling. Configuration merges in layers: company, team, repository, directory, user, local. A later layer can add a plugin. It cannot remove one. A repository can declare the plugins anyone working in it needs. The same tree feeds laptops, hosted agents, and search.

`aifx` also refuses to let a skill ship a file that installs an MCP server. Tool definitions were the budget problem: more than 100 tools put 50,000 to 70,000 tokens of descriptions into the window before the user typed.

## What a run costs, and whether the skill helped

Hooks emit OpenTelemetry for session start and tool calls. When the tool is a skill, the event has the skill, the version, and whether the agent chose it or the user invoked it. The event has no prompt and no file contents. From those events a skill gets users, retention, cost, latency, and errors, on a page the author can see.

Cost of one invocation is the difference between the session's running total just before the call and just after it. That includes the model reading the skill, the following turns, and the tool calls in that window. It is compared before and after a change, not treated as a bill.

Quality is not a single pass rate. A suite is roughly 5 percent golden cases with a fixed input, an expected output, and mocked tools; 80 percent real prompts graded on the trajectory, meaning whether the agent used the right tools in the right order; and 15 percent cases the author judges. They run in a background agent platform, a managed sandbox, and remote dev machines. The sandbox is what catches a skill that only works because of a file on the author's laptop.

A pass rate of 70 to 90 percent has been more useful than 100 percent. A perfect score often means the judge cannot see a real change in the answer. Judges do better against a set a person has labeled.

The comparison that decides whether a skill should exist is a replay. The same prompts run with the skill and without it. A blind judge picks the better answer. For a warehouse-query skill, sessions without it made about 13 percent more tool calls, had about six times as many tool errors, took about 31 percent longer, and lost 87 percent of the comparisons. The same test deletes words. As models improve, a longer skill can get worse, and the skill should shrink or be retired.

## Making the common path code

Deterministic steps were burning tokens inside the model: run a query, read chat, search code. The agent wanted the result and was loading every tool definition to get it. Those flows moved into scripts that call tools through a gateway. The script's result goes to a file. The model reads the part it needs. Uber's estimate for one 50-row query: about 1.4 million tokens through a tool server, against about 900 tokens when a script runs it. Other skills call those scripts by name.

Three other levers, measured per skill because they do not all move the same direction:

- Run the skill's work in a worker on a cheaper model. A tracing skill's cost per call fell about 46 percent. A deployment skill did not move in its first week.
- Run a small script when the skill loads, if the output is short and always needed. One search skill went from four turns to three, and its mean cost fell about 32 percent.
- Move polling out of the session. In the twenty most expensive sessions, notification turns were about a third of the spend. Pull-request polling moved to a background agent on a cheaper model.

## The agent files the bug

A skill breaks because a model update reads it differently, a tool changes a flag, or the harness changes. An always-on skill lets the agent file a structured report: what it tried, what it expected, what happened, what would fix it. Reports land on one board, grouped by skill. In three months agents filed thousands. Hundreds were fixed. Two sessions had been sharing a temp file for commit messages and rewriting each other's pull requests. A deploy skill passed seconds where the API wanted milliseconds. A lookup returned a different field, with no error, when the key was missing. A pull-request skill polled CI on a repository that has no CI, and retried a 404 until it timed out.

A person still triages and approves. In the systems that open pull requests, a review comment or a rejected change goes back into the eval set.

The spec of a skill is separate from the instructions. It records the goal, the required and forbidden tool calls, and which agents and models it targets. When a model changes, the instructions and the test prompts are regenerated from the spec. The behavior the eval checks is the spec. The prose the model reads is allowed to change.

A tool called Skill Workshop does that generation. A linter checks the result with pass/fail rules: numbered steps with one objective each, concrete commands instead of vague advice, and a table of errors and how to recover from them.

The biggest wins came from skills that gave the agent something it could not otherwise reach, like internal docs or warehouse queries. A skill that only helped the agent find tools helped least. The open problem is the workflow that is rarely run and expensive to get wrong, because there are too few real prompts to evaluate it.

## What to take from it

- Load context in stages. A short description always, the body when used, and the rest on demand keeps thousands of skills affordable.
- Ask whether a skill helps at all, not just whether it passes. An ablation (with versus without, judged blind) answers that.
- A 100% pass rate often means the eval cannot see a real change. Aim for 70–90% on a set a human has labeled.
- Move deterministic steps out of the model and into scripts. Tokens spent loading tool definitions for a lookup are wasted.
- Let the agent report its own failures in a structured way. It sees the broken step first.

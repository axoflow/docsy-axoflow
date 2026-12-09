---
name: check-prerequisites
description: "Read a how-to, tutorial, or getting-started page as a reader with no prior context, and list the accounts, roles, credentials, installed tools, existing product or cloud resources, and earlier steps that the page needs but never tells the reader to set up. Use when the user asks whether a page is missing prerequisites, what a new user or an agent would get stuck on, or to check a procedure before publishing; review-page runs it on how-to pages. Reports each assumption as stated, linked, late, or missing. Read-only."
---

# Check the prerequisites of a task page

A task page has a prerequisite gap when a step works only if the reader already
has something, or already did something, that the page never mentions. Writers
miss these gaps because their own setup already has everything. Models miss
them for the same reason: they fill the gap from what they know without
noticing it.

Adapted from GitBook's `prerequisite-gap-checker`
(<https://github.com/GitbookIO/docs-skills>, MIT).

Do not change any file unless the user asks for the fix after the report.

## Step 1: Build the page text

The reader sees the rendered page, so check that, not the source alone.

1. Read the page.
2. Expand every `{{< include-headless "<file>" >}}` and `{{% readfile ... %}}`
   with the content of the file under `content/headless/`.
3. Keep the targets of links (`relref`, `xref`) as page paths. Don't read the
   linked pages: a link counts as Linked, whatever the target says.
4. Ignore `glossary_tooltip`: a tooltip explains a term, it doesn't provide
   a prerequisite.

If the page is not a task page (a concept or reference page with no steps),
say so and stop.

## Step 2: Read the page cold

Start a subagent (`general-purpose`) and give it only the text from Step 1
and Steps 3–6 below. It must not read other files of the repository. If you
are that subagent, or can't start one, run the steps yourself. Don't start
another subagent.

The subagent is the same model and knows how similar products work, so every
flag needs evidence on the page. Flag an assumption only when the page shows
that a step needs it: a command the step runs, a value or variable it uses, a
resource it acts on, a UI element it selects, or a requirement the page
mentions anywhere. If the page shows the need and never provides it, flag it,
even if you could guess the answer. If the need comes only from what you know
about similar tools, don't flag it.

## Step 3: Find the task and the end state

Write one sentence: what the reader has when they finish.

## Step 4: List the assumed state of each step

For every step, ask what must already be true for it to work:

- **Product access**: an account, a tenant, the role or permission the step
  needs
- **Product resources**: the objects the step selects or changes, for example
  a registered AxoRouter, a host, a connector rule, a flow, a destination, a
  store, a label a selector uses, or a source or destination driver in the
  configuration
- **Credentials**: API keys, tokens, certificates, passwords, and where they
  come from
- **Third-party setup**: a cloud account, an app registration, a cluster, a
  database, a table, and the permissions on it, when the page uses them
- **Installed tools**: a CLI, a runtime, a package, and its version if it
  matters
- **Environment**: network access the page names (ports, firewall rules),
  environment variables, config files, the working directory
- **Earlier steps**: things done on another page, or values from an earlier
  step (an ID, a URL, a secret)

## Step 5: Classify each item

- **Stated**: the page says to have or do it before the step that needs it.
- **Linked**: the page links to where it's covered, before the step that
  needs it.
- **Late**: the page mentions it, but only after the step that needs it.
- **Missing**: the page never mentions it.

Rate each Late or Missing item:

- **Blocks**: the step fails or can't start without it.
- **Slows**: the reader can work it out, but has to stop and search.

Drop the noise:

- General computer skills: a terminal, a browser, a text editor.
- Anything an audience statement on the page covers, such as "This guide
  assumes you know Kubernetes."
- Anything the introduction says the reader has; count it as Stated.
- Wording problems: example values that should be placeholders, unexplained
  terms, vague UI locations. `review-page` covers those.

Keep one item per assumption, even if several steps need it.

## Step 6: Report

Start with the end-state sentence. Then one table of the Late and Missing
items, Blocks first:

| Step | Assumes | Status | Impact | Suggested fix |
|------|---------|--------|--------|---------------|

Cite steps as `<absolute-file-path>:<line-number>`, using the line in the
source file (or in the headless snippet, if the step comes from one).

After the table, list the Stated and Linked items one per line, so the writer
sees what the check considered.

This check flags too much more often than too little. Present the results as
things a reader might trip on, and let the writer decide.

## Fixing, if asked

Add or update a **Prerequisites** section before the first step, and move the
Late items there. Link to the page that covers each item where one exists. Do
not invent specifics such as a role name, a permission, or a version number:
check them in the product source or the existing docs, and write
`[writer to confirm]` where you can't.

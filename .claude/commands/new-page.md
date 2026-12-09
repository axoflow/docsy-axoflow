Create a new documentation page.

Ask me for:
1. The parent section (directory under `content/`)
2. The page title
3. The page type: how-to, concept, reference, or troubleshooting. Suggest
   one from the title (a how-to title starts with a verb, a concept title
   names the concept). If the page would mix types, say so, and suggest two
   pages (see `.claude/skills/docs-ia/references/diataxis.md`).
4. The sidebar weight (or suggest one based on siblings)
5. A one-sentence description for the front matter (50–160 characters, says
   what the page covers)

Then:
- Create the Markdown file with correct YAML front matter
- Add the skeleton of the page type below. Replace the bracketed parts with
  placeholders that name what goes there; don't write the content yet
- Use the project's product shortcodes instead of literal product names, as
  the sibling pages do
- Show me the `hugo server` URL where the page will appear
- Do NOT write actual content yet; wait for my instructions

## How-to

```markdown
[One or two sentences: what the reader achieves, and when they need it.]

## Prerequisites

- [Access, role, or permission]
- [Resources that must already exist, with links to the pages that create them]

## [Task, starting with a verb] {#anchor}

1. [Step]
1. [Step]
1. [Last step]

[How to confirm that it worked: what the reader sees, or a command and its
expected output.]

## Next steps

- [Link to the page the reader needs after this task]
```

## Concept

```markdown
[What it is, in one or two sentences, and why the reader cares.]

## How [the concept] works {#anchor}

[The mechanism, the parts, and how they relate. Add a diagram if it helps,
and describe it in the text too.]

## When to use [the concept] {#anchor}

[The situations it fits, and the alternatives and their tradeoffs.]

## Limitations {#anchor}

[What it doesn't do, and the version or platform scope.]

## Related pages

- [How-to that uses it]
- [Reference of its options]
```

## Reference

```markdown
[What this page lists, and the version or platform scope.]

## [Object] options {#anchor}

`option-name`
: [What it does. Type, default value, accepted values.]

## Examples {#anchor}

[A complete, working example with a sentence that says what it does.]
```

## Troubleshooting

```markdown
[The symptom, as the reader sees it: the error message verbatim, or the
behavior.]

## Cause {#anchor}

[Why it happens, and the versions or environments affected.]

## Fix {#anchor}

1. [Step]
1. [Step]

## Verify the fix {#anchor}

[What the reader sees when the problem is gone.]

## If the problem persists {#anchor}

[What to check next, what to collect (logs, versions), and where to get
support.]
```

In the skeletons, `#anchor` stands for an explicit anchor in lowercase, with
hyphens. Add it only where the section is likely to be linked; a heading with
a shortcode always needs one.

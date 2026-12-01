/*
 * Measures the marketing chrome's rendered geometry and type, on axoflow.com or
 * on this documentation site, and prints one JSON object per menu.
 *
 * Paste into the DevTools console on BOTH sites at the SAME window width, save
 * both outputs, and diff them. It reports boxes and type — not selectors and not
 * declarations — because that is the only thing the two sides have in common:
 * they reproduce the same panel with deliberately different mechanisms (live's
 * 1px rule is its own grid track, ours is a border; live's dark fill is
 * `:last-child`, ours is a named column), and a comparison of CSS text calls
 * every one of those a difference while a comparison of boxes does not.
 *
 * THREE THINGS ARE NORMALIZED so the two sides are comparable at all. Without
 * them the diff is all false positives:
 *
 *   Gaps are measured between CONTENT edges, not border-box edges. Live spends
 *   the gap between two columns as `2rem | 1px divider track | 2rem`; we spend
 *   it as `margin 2rem | border 1px | padding 2rem`. Border-box edges say 65px
 *   against 32px; content edges say 65 against 65, which is the truth.
 *
 *   A SECTION is a heading block and everything under it. Live splits those
 *   into two children of the column (`item-top` then `collection-wrapper`);
 *   ours is one `.axo-nav-group`. Counting children says 2 against 1, so the
 *   profile names what starts a section instead.
 *
 *   A RULE ABOVE A SECTION is a sibling `divider-horizontal` element on live
 *   and a `border-top` on ours. `ruleAbove` asks the question rather than
 *   reading the property.
 *
 * Nothing here writes to the page beyond opening a menu, and every menu it
 * opens it closes again.
 */
(() => {
  'use strict';

  const round = (n) => Math.round(n * 2) / 2; // half-pixel, which is live's own grid

  /* Which site are we on? The docs bar and the marketing bar share no classes,
     which is the whole reason this script exists. */
  const PROFILES = {
    live: {
      // v4 since December 2026. The phone menu and the footer kept `v3-*`.
      bar: '.v4-navbar_component, .v4-navbar_menu',
      megaItem: '.v4-navbar_mega-menu-dropdown',
      megaToggle: '.v4-navbar_mega-dropdown-toggle',
      // What `w--open` goes on. Not the panel box: it carries a transparent
      // 1.5rem `padding-top` above the panel, which would offset every top.
      list: '.v4-navbar_mega-dropdown-list',
      panel: '.v4-navbar_mega-dropdown-content',
      colsBlock: '.v4-navbar_mega-dropdown-content',
      column: '.v4-navbar_mega-dropdown-col',
      highlight: '.v4-navbar_mega-dropdown-col.v2-background-color-secondary',
      subcols: '.v4-navbar_mega-dropdown-item-wrapper',
      // v4's product grid has no sub-column elements: one grid, filled row by
      // row, headings first, an empty <div> for a gap. Column i is every n-th
      // cell after the n headings.
      subcolumns(wrapper) {
        const kids = Array.from(wrapper.children);
        const n = kids.findIndex((k) => k.tagName === 'A');
        if (n <= 0) return [];
        return kids.slice(0, n).map((heading, i) => ({
          heading,
          rows: kids.slice(n).filter((k, j) => j % n === i && k.tagName === 'A')
            .map((a) => a.querySelector('.v4-navbar_mega-sublink_name') || a),
        }));
      },
      // What starts a section of a column: a heading block, the product grid,
      // or a bare blurb (Blog's Podcast line). The link collection under a
      // heading block is its sibling, not a section of its own.
      section: ':scope > .v4-navbar_mega-dropdown-item-top,'
        + ':scope > .v4-navbar_mega-dropdown-item-wrapper,'
        + ':scope > .text-size-tiny',
      ruleAbove(section) {
        // Spacers sit either side of the divider in v4.
        let prev = section.previousElementSibling;
        while (prev && /spacer-/.test(prev.className)) prev = prev.previousElementSibling;
        if (!prev || !/divider-horizontal/.test(prev.className)) return null;
        const s = getComputedStyle(prev);
        return `${s.borderTopWidth} ${s.borderTopColor}`;
      },
      groupTitle: '.v4-navbar_mega-dropdown-item-top .v4-navbar_mega-link',
      groupDesc: '.v4-navbar_mega-dropdown-item-top .text-size-tiny',
      link: 'a.v4-navbar_mega-dropdown_link',
      describedLink: '.v4-navbar_mega-sublink_name',
      linkDesc: '.v4-navbar_mega-sublink .text-size-tiny',
      cardIcon: '.v4-navbar_mega-sublink_icon',
      banner: '.v2-banner_component',
      footerColumn: '.v3-footer_row-1_column',
      open(item) {
        const toggle = item.querySelector(this.megaToggle);
        if (!toggle) return false;
        toggle.click();
        const list = item.querySelector(this.list);
        if (list && !list.classList.contains('w--open')) {
          // Webflow opens on hover as well as click; if neither took, set the
          // state it would have set. Same computed styles either way.
          toggle.classList.add('w--open');
          list.classList.add('w--open');
        }
        return true;
      },
      close(item) {
        const toggle = item.querySelector(this.megaToggle);
        const list = item.querySelector(this.list);
        if (toggle) toggle.classList.remove('w--open');
        if (list) list.classList.remove('w--open');
      },
    },
    docs: {
      bar: 'nav.td-navbar',
      megaItem: '.axo-nav--bar .axo-nav-item:has(.axo-nav-panel--mega)',
      megaToggle: '.axo-nav-toggle',
      panel: '.axo-nav-panel--mega',
      colsBlock: '.axo-nav-cols',
      column: '.axo-nav-col',
      highlight: '.axo-nav-col--highlight',
      subcols: '.axo-nav-subcols',
      subcolumns(wrapper) {
        return Array.from(wrapper.querySelectorAll(':scope > .axo-nav-subcol')).map((col) => ({
          heading: col.querySelector(':scope > .axo-nav-group-title'),
          rows: Array.from(col.querySelectorAll('.axo-nav-link-body > a')),
        }));
      },
      section: ':scope > .axo-nav-group, :scope > .axo-nav-subcols',
      ruleAbove(section) {
        const s = getComputedStyle(section);
        return parseFloat(s.borderTopWidth)
          ? `${s.borderTopWidth} ${s.borderTopColor}` : null;
      },
      groupTitle: '.axo-nav-group-title',
      groupDesc: '.axo-nav-group-desc',
      // A described row is live's `_nested` product row (22px), not one of its
      // `_dropdown_link`s; counting it as a link put Products' rows into
      // `linkType` and `linkPitch` with nothing on live to compare them to.
      // `> a` under the link body, not `li:has(...) a`: the bar's own
      // `.axo-nav-item` is an `li` and has every description in its panel.
      link: '.axo-nav-link-body:not(:has(> .axo-nav-link-desc)) > a',
      describedLink: '.axo-nav-link-body:has(> .axo-nav-link-desc) > a',
      linkDesc: '.axo-nav-link-desc',
      cardIcon: '.axo-nav-card .axo-nav-icon',
      banner: '.axo-announcement',
      footerColumn: '.td-footer__column',
      open(item) {
        const toggle = item.querySelector(this.megaToggle);
        if (!toggle) return false;
        // `aria-expanded` is the whole of the state — see the note in
        // assets/js/axo-navbar.js — so this needs no script on the page.
        toggle.setAttribute('aria-expanded', 'true');
        return true;
      },
      close(item) {
        const toggle = item.querySelector(this.megaToggle);
        if (toggle) toggle.setAttribute('aria-expanded', 'false');
      },
    },
  };

  const site = document.querySelector(PROFILES.live.megaItem) ? 'live'
    : document.querySelector('nav.td-navbar') ? 'docs' : null;
  if (!site) {
    console.error('chrome-parity: neither the marketing bar nor the docs bar is '
      + 'on this page. Open axoflow.com or the local docs site.');
    return;
  }
  const P = PROFILES[site];
  const missing = [];

  /* ---------------------------------------------------------------- helpers */

  const box = (el, origin) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {
      // Relative to the panel, so the page's own gutters and the scrollbar do
      // not enter into it.
      x: round(r.left - (origin ? origin.left : 0)),
      right: round(r.right - (origin ? origin.left : 0)),
      w: round(r.width),
      h: round(r.height),
    };
  };

  /* The content box, which is what makes the two sides comparable: see the
     note at the top about where each spends the gap between two columns. */
  const content = (el, origin) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    const left = parseFloat(s.paddingLeft) + parseFloat(s.borderLeftWidth);
    const right = parseFloat(s.paddingRight) + parseFloat(s.borderRightWidth);
    const base = origin ? origin.left : 0;
    return {
      x: round(r.left + left - base),
      right: round(r.right - right - base),
      w: round(r.width - left - right),
    };
  };

  const gap = (a, b, origin) => {
    if (!a || !b) return null;
    return round(content(b, origin).x - content(a, origin).right);
  };

  /* Live wraps some text in a block whose own type is not what renders: its
     blurb's `.text-size-tiny` computes 18px and draws 22.8px lines, its
     sub-column heading computes 400/21px and draws 25.2. Read the innermost
     element that still holds all of the text. */
  const type = (el) => {
    if (!el) return null;
    while (el.children.length === 1
      && el.children[0].textContent.trim() === el.textContent.trim()) {
      el = el.children[0];
    }
    const s = getComputedStyle(el);
    return {
      fontSize: s.fontSize,
      fontWeight: s.fontWeight,
      lineHeight: s.lineHeight,
      color: s.color,
    };
  };

  const edges = (el) => {
    if (!el) return null;
    const s = getComputedStyle(el);
    const pick = (v) => (parseFloat(v) ? v : null);
    return {
      padding: [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft]
        .map((v) => round(parseFloat(v))).join(' '),
      borderTop: pick(s.borderTopWidth) && `${s.borderTopWidth} ${s.borderTopColor}`,
      borderLeft: pick(s.borderLeftWidth) && `${s.borderLeftWidth} ${s.borderLeftColor}`,
      background: s.backgroundColor === 'rgba(0, 0, 0, 0)' ? null : s.backgroundColor,
    };
  };

  const need = (el, what) => {
    if (!el) missing.push(what);
    return el;
  };

  /* The y-distance between consecutive rows of a link list: the rhythm the
     stylesheet's comments quote ("37.2px centres"), and the thing most likely
     to drift by a few pixels without anyone noticing. */
  const pitch = (nodes) => {
    const tops = nodes.map((n) => n.getBoundingClientRect().top);
    const deltas = tops.slice(1).map((t, i) => round(t - tops[i]));
    return deltas.length ? deltas : null;
  };

  /* ------------------------------------------------------------------- menus */

  const measureColumn = (col, origin) => {
    const sections = Array.from(col.querySelectorAll(P.section))
      .filter((s) => s.offsetHeight || s.offsetWidth);

    const subcolsEl = col.querySelector(P.subcols);
    const subcolumns = subcolsEl ? P.subcolumns(subcolsEl) : [];
    const cardIcon = col.querySelector(P.cardIcon);

    return {
      title: (col.querySelector(P.groupTitle)?.textContent || '').trim(),
      box: box(col, origin),
      content: content(col, origin),
      edges: edges(col),
      // A section is a heading block and what hangs under it, per the profile —
      // not a child count, which the two sides do not agree on. A column that
      // gained or lost one shows up here before it shows up in a screenshot.
      sectionCount: sections.length,
      // The content top: our rule above a section is its own border and
      // padding, live's is a sibling, so the border-box top is not comparable.
      sectionTops: sections.map((s) => {
        const cs = getComputedStyle(s);
        return round(s.getBoundingClientRect().top - origin.top
          + parseFloat(cs.borderTopWidth) + parseFloat(cs.paddingTop));
      }),
      sectionRules: sections.map((s) => P.ruleAbove(s)),
      titleType: type(col.querySelector(P.groupTitle)),
      descType: type(col.querySelector(P.groupDesc)),
      linkType: type(col.querySelector(P.link)),
      linkPitch: pitch(Array.from(col.querySelectorAll(P.link)).slice(0, 4)),
      describedLinkType: type(col.querySelector(P.describedLink)),
      linkDescType: type(col.querySelector(P.linkDesc)),
      cardIcon: cardIcon ? box(cardIcon, origin) : null,
      // Both sides lay the product grid out as a CSS grid, so the resolved
      // tracks compare directly. Per column: the heading and its rows' left
      // edges and pitch, which is what a reader sees line up.
      subcolTracks: subcolsEl ? getComputedStyle(subcolsEl).gridTemplateColumns : null,
      subcolGap: subcolsEl ? getComputedStyle(subcolsEl).columnGap : null,
      subcols: subcolumns.length ? subcolumns.map((c) => ({
        heading: (c.heading?.textContent || '').trim(),
        headingType: type(c.heading),
        headingBox: box(c.heading, origin),
        rows: c.rows.map((r) => (r.textContent || '').trim().replace(/\s+/g, '')),
        rowX: c.rows.map((r) => box(r, origin).x),
        rowPitch: pitch(c.rows),
      })) : null,
    };
  };

  const results = { site, viewport: `${window.innerWidth}x${window.innerHeight}`, menus: [] };

  document.querySelectorAll(P.megaItem).forEach((item) => {
    const name = (item.querySelector(P.megaToggle)?.textContent || '').trim()
      .split('\n')[0];
    if (!P.open(item)) return;
    const panel = need(item.querySelector(P.panel), `panel for "${name}"`);
    if (!panel) { P.close(item); return; }

    const origin = panel.getBoundingClientRect();
    const colsBlock = item.querySelector(P.colsBlock);
    const highlight = item.querySelector(P.highlight);
    const columns = Array.from(item.querySelectorAll(P.column))
      .filter((c) => c !== highlight);

    results.menus.push({
      name,
      panel: { box: box(panel, origin), edges: edges(panel) },
      columnsBlock: colsBlock
        ? {
          box: box(colsBlock, origin),
          content: content(colsBlock, origin),
          edges: edges(colsBlock),
        } : null,
      columnGap: columns.length > 1 ? gap(columns[0], columns[1], origin) : null,
      // Resolved tracks of the panel grid. Live's include its 1px divider
      // tracks; ours draws the rule as a pseudo-element, so expect live to
      // carry one more `1px` entry per rule and its fr tracks a third of a
      // pixel narrower.
      tracks: colsBlock ? getComputedStyle(colsBlock).gridTemplateColumns : null,
      // Which column is tinted, in DOM order: v4 moves it per panel.
      columnOrder: Array.from(item.querySelectorAll(P.column))
        .map((c) => (c === highlight ? 'highlight' : 'white')),
      columns: columns.map((c) => measureColumn(c, origin)),
      highlight: highlight ? measureColumn(highlight, origin) : null,
      // The tinted column as a share of the panel.
      highlightShare: highlight
        ? `${round((highlight.getBoundingClientRect().width / origin.width) * 1000) / 10}%`
        : null,
    });
    P.close(item);
  });

  /* -------------------------------------------------------- the rest of it */

  const banner = document.querySelector(P.banner);
  results.banner = banner
    ? { box: box(banner), edges: edges(banner), type: type(banner.querySelector('a') || banner) }
    : null;

  const footerColumns = Array.from(document.querySelectorAll(P.footerColumn));
  results.footer = footerColumns.length ? {
    columnCount: footerColumns.length,
    columns: footerColumns.map((c) => box(c)),
    titleType: type(footerColumns[0].querySelector('p, div')),
    linkType: type(footerColumns[0].querySelector('a')),
    linkPitch: pitch(Array.from(footerColumns[0].querySelectorAll('a')).slice(0, 4)),
  } : null;

  results.missing = missing;

  const out = JSON.stringify(results, null, 2);
  console.log(out);
  if (typeof copy === 'function') {
    copy(out);
    console.log('%cCopied to the clipboard. Save it as '
      + `chrome-parity-${site}-${window.innerWidth}.json`, 'font-weight:bold');
  }
  return results;
})();

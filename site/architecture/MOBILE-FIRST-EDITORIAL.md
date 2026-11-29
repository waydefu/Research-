# Mobile-first editorial refinement — 2026-11-30

Baseline: `7c15b535aa36d38a7edbe0f87bf4b2fd5ac6d582` (PR #107). Owner requests learning-driven UI optimization, especially mobile. No merge/deploy authorization for this new PR.

## Evidence → design decisions

- [CJK typography](../../research/2026-11-universal-web-engine/35-ui-typography-readability-and-cjk.md): 38ic candidate prose measure with 70ch fallback; no external font; less negative tracking on small Chinese headings, readable code.
- [Immersive luxury review](../../research/2026-11-universal-web-engine/32-aurea-residences-immersive-luxury-web-ux-review.md): preserve a visual-first opening but reveal the primary CTA within a normal phone viewport; keep native scroll and no-JS links. Reference-site motion remains unverified.
- [GradientDeck study](../../research/2026-11-universal-web-engine/36-gradientdeck-design-md-library-for-agents.md): retain original tokens, controlled cyan/gold, restrained borders and native states; no copying of third-party designs or assets.

## Implemented scope

Home: adaptive art reserve, compact mobile typography and CTA composition. Archive: native jumps to all records, domains and topics; compact filters at 380–520px, preserve labels and clear action, suppress decorative result thumbnails at ≤360px. Search: query first in DOM/keyboard order, then source scope and facets; compact mobile heading. Reader: CJK measure, 44px TOC targets, readable code size. Navigation: scrollable menu in short viewports. No new packages, research edits, routes removed, or workflow changes.

## Verification and rollback

New Playwright viewport and no-JS anchor tests augment existing gates. Run repository checks and the complete site build/provenance/E2E via CI. Local runtime tests and phone visual/thermal measurements NOT RUN in this session; do not treat viewport assertions as owner aesthetic approval. Revert this PR's commit to restore previous UI; no migrations.

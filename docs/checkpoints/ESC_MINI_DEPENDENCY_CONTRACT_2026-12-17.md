# ESC.vn Mini Build — Source Dependency Contract (17/12/2026)

## UPDATE — ESC Table checkbox-only dependency UI (17/12/2026, 22:42 ICT)

- Owner requirement: expose **only two independent checkboxes**: `Phụ thuộc Product`, `Phụ thuộc Post`. Both may be checked; no ID inputs, scope dropdown, render dropdown or override toggle.
- PHP `ngocnhanvo/escvn-php@master` HEAD `84019fffaac29aeb21dd47ab38721552b1c2ed3b`:
  - Editor persists checked entries as `{type:product|post, scope:all}` and `render:build`.
  - Both unchecked persists an explicit empty `dependencies:[]` contract, never silently inherits API defaults.
  - Safe source-change guard, capabilities, nonce, CAS TablePress journal and runtime Full fallback retained.
  - UI mounts adjacent to existing ESC Table Source API row; no old fake DOM ID.
- Astro `ngocnhanvo/escvn-astro@master` HEAD `30146f6980390ab76f8c91f65fa7d4cbefd79c98`: accepts explicit empty dependency declaration and retains safe Full fallback; two checked types produce separate per-Page source edges.
- CI: PHP/ESC Table [#50091286037](https://github.com/ngocnhanvo/escvn-actions/actions/runs/50091286037) **SUCCESS**; Astro Mini QA [#50091395070](https://github.com/ngocnhanvo/escvn-actions/actions/runs/50091395070) **SUCCESS**; architecture [#50091394854](https://github.com/ngocnhanvo/escvn-actions/actions/runs/50091394854) **SUCCESS**.
- Production [#50091502615](https://github.com/ngocnhanvo/escvn-actions/actions/runs/50091502615) **SUCCESS**, checkout exact PHP SHA `84019ff...`, atomic FTP install and REST status smoke PASS.
- **Unverified:** authenticated WordPress ESC Table editor browser UI readback/save; production Full SSG marker and reverse manifest activation for new checkbox selections; original custom API Mini renderer remains **disabled** until signed HTML+JSON parity proof.
- No Astro Full Build was requested for the admin UI-only change. Keep existing safety gates.

## VERIFIED NOW

- WordPress source `ngocnhanvo/escvn-php@master`: `9d52968919c52e003d3a16144a6faa09a420c56a` (contract, TablePress data-source REST decoration, editor AJAX, CAS journal, PHP regression, docs).
- Astro source `ngocnhanvo/escvn-astro@master`: `fb90b0f1dfe043b4b94fce3ad006123739f262f9` (read `meta.mini`, preserve source scopes in SSG page marker, conservative tests).
- VPS scanner `webnvnesc/vps-buildweb@main`: `d8d89b16009a27a3a384a7faf1a60057e60ff19c` (reverse dependency index with strict validation, force Full for unverified contracts, multiple-page test).
- PHP CI `ngocnhanvo/escvn-actions` [#50084691928](https://github.com/ngocnhanvo/escvn-actions/actions/runs/50084691928): **SUCCESS**.
- Astro QA [#50084432966](https://github.com/ngocnhanvo/escvn-actions/actions/runs/50084432966): **SUCCESS** (original component renderer regression included).
- VPS scanner QA [#50084751280](https://github.com/webnvnesc/vps-buildweb/actions/runs/50084751280): **SUCCESS**.
- ESC Table production deploy [#50084984705](https://github.com/ngocnhanvo/escvn-actions/actions/runs/50084984705): **SUCCESS** including REST status smoke HTTP 200. WordPress source-level contract code is deployed.
- Read-only LIVE REST QA [#50085580394](https://github.com/ngocnhanvo/escvn-actions/actions/runs/50085580394): **SUCCESS** (collection/detail parity, typed numeric ID).
- Full production build request [#50085221625](https://github.com/ngocnhanvo/escvn-actions/actions/runs/50085221625): **FAIL**, missing `BUILD_HUB_DISPATCH_TOKEN` in Actions. Private Hub workflow itself is **build-only NO FTP**, not a production release substitute.
- Build-only Full verification [#50085717452](https://github.com/webnvnesc/vps-buildweb/actions/runs/50085717452): **SUCCESS**, Astro source `fb90b0f1dfe043b4b94fce3ad006123739f262f9`, build stage 24 seconds; logs explicitly show `deploy_production=false` and no remote writes. Does **NOT** publish production.

## BEHAVIOR

Admin ESC Table > edit > **Phụ thuộc Mini Build** now exposes only Product/Post checkbox flags; selected types use `scope:all` and `render:build`. Back-end remains able to read legacy `scope:ids|all|unknown` and `render:build|client` contracts. Overrides saved in option `esc_table_mini_contracts` and anchored to specific table/API URL. First-party PHP endpoints can declare `esc_table_mini_api_contract` once. REST responds with `meta.mini`; the original Full SSG pipeline inherits metadata without per-page edits or additional network dependency scans. The on-demand scanner produces `dependency_index.product|post.all|unknown|by_id`, mapping API → ESC Table → Pages.

Saving a changed override emits a real TablePress journal revision by existing CAS journal. The new contract metadata will be seen by a following Full Build.

The source-level **dependency graph is NOT a Mini renderer**. Unknown API and unverified custom-API data, including `render:client`, conservatively require Full Build. No backend routes/HTML are selectively deployed for these sources. Legacy Post/Product Mini gates remain disabled on production; no change to feature flags.

## NEXT REQUIRED WORK

1. Restore/authorize existing production build gateway credentials (missing `BUILD_HUB_DISPATCH_TOKEN`) or use the already-approved WordPress/VPS Direct production Full Build control. Do not introduce an alternate bypass/deploy workflow. Build-only CI does not imply new Astro markers are live.
2. On production admin, verify ESC Table editor panel, save a test source contract once (with permission), check `meta.mini` on table list/detail/delta feed, and verify the resulting journal entry. No test contract was fabricated during this implementation.
3. After approved Full Build and production smoke, inspect the generated per-page SSG markers and verify one ESC Table reused on multiple Pages is included in reverse index.
4. Implement & prove generic custom API refresh from original Astro component (including changing result membership / multi-type dependencies), atomic Page JSON + HTML replacements, signed provenance & rollback. Only after real LIVE QA permit custom-API Mini. Otherwise retain Full.

## Primary documentation

`ngocnhanvo/escvn-php@master/docs/esc-mini-dependency-contract.md`

Status: **PARTIAL** — source contract and production WordPress deployed, Astro Full publication and custom Mini rendering not yet accepted.

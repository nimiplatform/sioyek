> **Independent Nimi adaptation** of [ahrm/sioyek](https://github.com/ahrm/sioyek)
>
> Nimi maintains this unofficial fork. No upstream endorsement is implied. [Report issues with this version to Nimi](https://github.com/nimiplatform/nimi/issues).
>
> Upstream maintainers are welcome to take over the integration. We honor requests to remove it even when the license allows continued use. [Adaptation policy](https://github.com/nimiplatform/nimi/blob/main/OPEN_SOURCE_ADAPTATIONS.md) · [ecosystem@nimi.ai](mailto:ecosystem@nimi.ai)

# Sioyek (Nimi App)

Local-first, keyboard-driven research paper and textbook workstation adapted from [ahrm/sioyek](https://github.com/ahrm/sioyek) (upstream baseline commit `1d5534a`, GPL-3.0) for Nimi (`managed-web` + `web`).

## Upstream & License

- **Upstream repository:** `https://github.com/ahrm/sioyek` (`1d5534a`)
- **License:** GNU General Public License v3.0 ([LICENSE](./LICENSE))

## Architecture

- **Core domain (`src/core/`)**:
  - `types.ts`: Papers, structured blocks (equations, theorems, definitions, vector figures, appendices, citations), portals, typed highlights (`a`–`d`), and local/global marks.
  - `seed.ts`: Four richly structured technical papers (*Raft Consensus Monograph*, *Transformer Attention & Positional Geometry*, *CRDT Formal Foundations*, *Thermal Fluid Boundary Layers*) with pre-wired same-paper and cross-paper portals.
  - `portals.ts`: Sioyek Portal Engine (exact & proximity auto-teleport, cross-paper resolution, Smart Jump reference matching, regex search, highlight filtering, and mark management).
  - `commands.ts`: Sioyek `:` command palette parser and fuzzy command matcher.
  - `importExport.ts`: `.md`/`.txt`/`.json` paper import and study dossier / JSON bundle export.
  - `storage.ts`: `localStorage` persistence (`sioyek.nimi.workspace.v1`).
- **Nimi integration (`src/nimi/`)**:
  - `runtime.ts`: On-demand `requireNimiRuntime({ feature: 'AI Paper Tutor', slotId: 'paper_tutor' })`, streaming turn helper (`maxTokens: 2048`), and passive `<nimi-shell>` lifecycle handling that retains local workspace state on transient disconnect.
  - `tutor.ts`: Grounded prompt builder and lenient JSON parser for the AI Paper & Equation Portal Tutor.
  - `portals-provider.ts`: Read-only `io.github.nimiplatform.sioyek.portals.v1` integration provider exposing `portals.list` and `highlights.list`.

## Development Commands

```bash
pnpm install
pnpm exec nimi-app sync
pnpm run dev:web          # http://127.0.0.1:4507
pnpm exec tsc --noEmit
pnpm test
pnpm run build
pnpm run build:web
pnpm exec nimi-app check --json
pnpm exec nimi-app pack --target desktop-universal --json
```

# Herramientas de QA de terceros

Copiadas tal cual desde sus repositorios oficiales el 21 dic 2026. Sin hooks, settings ni MCP.

| Qué | Origen | Versión | Licencia |
|---|---|---|---|
| `.claude/skills/agent-browser/SKILL.md` (el stub que instala `npx skills add vercel-labs/agent-browser`) | [vercel-labs/agent-browser](https://github.com/vercel-labs/agent-browser), `skills/agent-browser/` | commit `bd5d91b` | Apache-2.0 |
| `agent-browser` (CLI, dependencia de desarrollo fijada en `package.json`) | npm `agent-browser` | 0.45.1 | Apache-2.0 |
| `.claude/skills/webapp-testing/` | [anthropics/skills](https://github.com/anthropics/skills), `skills/webapp-testing/` | commit `c82f95b` | Apache-2.0 (`LICENSE.txt`) |

El método de recorrido exploratorio (`dogfood`) no se copia: lo sirve el CLI instalado con `agent-browser skills get dogfood`, así coincide siempre con la versión de `package.json`.

`.claude/skills/qa-exploratoria/` y `scripts/qa/` son de este proyecto: adaptan las dos herramientas a Dale Cancha (rutas, cuentas del seed, tamaños, reglas de staging y producción).

Para actualizar: subí la versión de `agent-browser` en `package.json` y volvé a copiar los archivos de arriba desde el commit nuevo, sin editarlos.

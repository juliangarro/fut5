# Piezas tomadas de everything-claude-code (ECC)

Origen: https://github.com/affaan-m/everything-claude-code, commit `58749dcbb288910eafe63fe521fe4180beb05596` (2026-12-20).

| Archivo aquí | Archivo en ECC | Cambios |
|---|---|---|
| `agents/database-reviewer.md` | `agents/database-reviewer.md` | Sección con reglas de Dale Cancha (solo lectura, nunca producción, patrones de `AGENTS.md`). |
| `agents/security-reviewer.md` | `agents/security-reviewer.md` | Sección con reglas de Dale Cancha (RLS primero, comprobantes, sin `npm audit fix`). |
| `agents/e2e-runner.md` | `agents/e2e-runner.md` | Sin Agent Browser ni `npx e2e` (piden instalaciones globales o llaves); solo Playwright con la config del repo. |
| `skills/security-review/SKILL.md` | `skills/security-review/SKILL.md` | Sin la sección de Solana/blockchain; nota sobre Next.js y dependencias. |
| `skills/e2e-testing/SKILL.md` | `skills/e2e-testing/SKILL.md` | Sin la sección Wallet/Web3; nota sobre la config de Playwright existente. |
| `commands/code-review.md` | `commands/code-review.md` | No publica en GitHub por defecto y nunca aprueba ni pide cambios; el humano aprueba. |

No se copiaron hooks, `settings.json`, configuraciones MCP ni scripts. AgentShield (`ecc-agentshield`) quedó fuera porque es un paquete npm que hay que instalar y ejecutar.

## Licencia de ECC

MIT License

Copyright (c) 2026 Affaan Mustafa

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

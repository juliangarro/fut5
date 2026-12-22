#!/usr/bin/env python3
"""Humo de QA con webapp-testing (Playwright en Python) para Dale Cancha.

Se corre a través del ayudante del skill, que levanta y apaga la app:

    python3 .claude/skills/webapp-testing/scripts/with_server.py \
      --server "npx next start -p 3001" --port 3001 --timeout 60 \
      -- python3 scripts/qa/humo_playwright.py http://localhost:3001 qa-output/playwright

Contra staging, la app ya está corriendo y no hace falta with_server.py:

    QA_VERCEL_SHARE=... QA_TOKEN_ANA=... QA_TOKEN_DUENO=... \
      python3 scripts/qa/humo_playwright.py https://<preview>.vercel.app qa-output/playwright

Recorre las mismas rutas que scripts/qa/humo.sh en 390x844 y 1440x900, con
sesiones abiertas por scripts/qa/sesion.mjs (sin contraseñas), y anota
respuestas 5xx, errores de la página y de consola, desborde horizontal y
redirecciones a /login. Suma los chequeos de diseño del skill
web-design-reviewer que no dependen de criterio: contraste de texto (WCAG AA),
botones chicos para el dedo en teléfono, texto recortado, imágenes sin alt y
foco visible con el teclado. Y los cortes automáticos del skill ux-audit:
axe-core (violaciones critical y serious), avisos de consola (no solo errores)
y LCP/CLS de cada pantalla. Nunca contra producción.
"""
import json
import os
import subprocess
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

APP = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3001"
OUT = Path(sys.argv[2] if len(sys.argv) > 2 else "qa-output/playwright")
(OUT / "capturas").mkdir(parents=True, exist_ok=True)

CANCHA = "5ea90000-0000-4000-8000-0000000000c1"
RUTAS = {
    "visitante": ["/", "/login", "/register", "/recuperar", "/legal/terminos", "/legal/privacidad",
                  "/pago/token-invalido", "/futbolero/unirse/token-invalido", "/ruta-que-no-existe"],
    "jugadora": ["/futbolero", "/futbolero/canchas", f"/futbolero/canchas/{CANCHA}", "/futbolero/reservas",
                 "/futbolero/reservas/5ea90000-0000-4000-8000-0000000000d1", "/futbolero/equipos",
                 "/futbolero/equipos/5ea90000-0000-4000-8000-0000000000e1", "/futbolero/amigos", "/futbolero/amigos?q=Be",
                 "/futbolero/jugadores/5ea90000-0000-4000-8000-000000000003", "/futbolero/perfil",
                 "/futbolero/avisos"],
    "dueno": ["/admin", "/admin/validaciones", "/admin/reservas", "/admin/agenda",
              "/admin/canchas", "/admin/canchas/nueva", f"/admin/canchas/{CANCHA}",
              f"/admin/canchas/{CANCHA}/validacion", f"/admin/canchas/{CANCHA}/editar/fotos", f"/admin/canchas/{CANCHA}/editar/descripcion",
              "/admin/clientes", "/admin/resenas", "/admin/insights", "/admin/perfil", "/admin/avisos",
              "/admin/mas"],
}
# Rutas que a propósito responden 404 (la página igual muestra su mensaje).
RUTAS_404 = {"/ruta-que-no-existe", "/pago/token-invalido", "/futbolero/unirse/token-invalido"}
CUENTAS = {"jugadora": "ana@staging.test", "dueno": "dueno@staging.test"}
TOKENS = {"jugadora": os.environ.get("QA_TOKEN_ANA", ""), "dueno": os.environ.get("QA_TOKEN_DUENO", "")}
SHARE = os.environ.get("QA_VERCEL_SHARE", "")
TAMANOS = {"telefono": (390, 844), "escritorio": (1440, 900)}

hallazgos = []
AXE = Path("node_modules/axe-core/axe.min.js")
# El aviso de "browsing-topics" lo da solo el Chromium de Playwright, que no trae
# Topics; en Chrome la cabecera Permissions-Policy lo apaga como corresponde.
# ux-audit: LCP < 4 s y CLS < 0,25 (presupuesto "pragmático" para el interior de una app).
LCP_MAX, CLS_MAX = 4000, 0.25
MEDIR_JS = r"""
() => new Promise((listo) => {
  let lcp = 0, cls = 0;
  new PerformanceObserver((l) => { for (const e of l.getEntries()) lcp = Math.max(lcp, e.startTime); }).observe({ type: "largest-contentful-paint", buffered: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) cls += e.value; }).observe({ type: "layout-shift", buffered: true });
  setTimeout(() => listo({ lcp: Math.round(lcp), cls: Math.round(cls * 1000) / 1000 }), 400);
})
"""

# Chequeos de diseño (skill web-design-reviewer). Devuelve una lista de textos.
DISENO_JS = r"""
(telefono) => {
  const out = [];
  const visible = (el) => {
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 2 && r.height > 2;
  };
  const rgba = (c) => { const m = c.match(/[\d.]+/g) || [0, 0, 0, 0]; return m.map(Number).concat([1]).slice(0, 4); };
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const fondo = (el) => {
    const capas = [];
    for (let n = el; n; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.backgroundImage && cs.backgroundImage !== "none") return null; // imagen o degradé: no se puede medir
      const c = rgba(cs.backgroundColor);
      if (c[3] > 0) { capas.push(c); if (c[3] >= 1) break; }
    }
    let res = [255, 255, 255];
    for (const c of capas.reverse()) res = res.map((v, i) => v * (1 - c[3]) + c[i] * c[3]);
    return res;
  };
  const texto = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim().length > 1);
  const nombre = (el) => (el.getAttribute("aria-label") || el.textContent || el.tagName).trim().replace(/\s+/g, " ").slice(0, 40);
  const vistos = new Set();
  for (const el of document.querySelectorAll("body *")) {
    if (!visible(el) || el.closest("nextjs-portal, .sr-only, [aria-hidden=true]")) continue;
    const cs = getComputedStyle(el);
    if (texto(el)) {
      const fg = rgba(cs.color); const bg = fondo(el);
      if (bg && fg[3] >= 0.99 && !el.closest("button:disabled, [aria-disabled=true], input:disabled")) {
        const a = lum(fg), b = lum(bg); const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        const px = parseFloat(cs.fontSize); const grande = px >= 24 || (px >= 18.66 && Number(cs.fontWeight) >= 700);
        const minimo = grande ? 3 : 4.5;
        const clave = "c" + nombre(el);
        if (ratio < minimo && !vistos.has(clave)) { vistos.add(clave); out.push(`contraste ${ratio.toFixed(2)}:1 (mínimo ${minimo}) en "${nombre(el)}"`); }
      }
      if ((cs.textOverflow === "ellipsis" || cs.overflow === "hidden" || cs.overflowX === "hidden") && el.scrollWidth > el.clientWidth + 1 && !el.matches("input, textarea, select")) {
        out.push(`texto recortado: "${nombre(el)}"`);
      }
    }
    if (telefono && el.matches("a[href], button, [role=button], input:not([type=hidden]), select, textarea, summary")) {
      const r = el.getBoundingClientRect();
      const enParrafo = el.matches("a") && el.closest("p, li") && cs.display === "inline";
      const clave = "t" + nombre(el);
      if (!enParrafo && (r.width < 24 || r.height < 24) && !el.closest("label") && !vistos.has(clave)) {
        vistos.add(clave); out.push(`blanco táctil de ${Math.round(r.width)}×${Math.round(r.height)} px (mínimo 24) en "${nombre(el)}"`);
      }
    }
  }
  for (const img of document.querySelectorAll("img")) if (visible(img) && !img.hasAttribute("alt")) out.push(`imagen sin alt: ${img.src.slice(0, 80)}`);
  return out.slice(0, 8);
}
"""

FOCO_JS = r"""
() => {
  const el = document.activeElement;
  if (!el || el === document.body) return null;
  // La marca puede estar en el elemento o en su contenedor (focus-within), como el buscador.
  const marca = [el, el.parentElement, el.parentElement?.parentElement].some((n) => {
    if (!n) return false;
    const cs = getComputedStyle(n);
    return (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0) || (cs.boxShadow && cs.boxShadow !== "none");
  });
  return marca ? null : `sin foco visible con el teclado en "${(el.getAttribute("aria-label") || el.textContent || el.tagName).trim().slice(0, 40)}"`;
}
"""


def anotar(rol, tam, ruta, que):
    hallazgos.append(f"- **{rol} · {tam} · `{ruta}`:** {que}")
    if os.environ.get("GITHUB_ACTIONS"):
        print(f"::warning title=QA webapp-testing ({rol} {tam})::{ruta} — {que}")


def estado_de(rol):
    if rol not in CUENTAS:
        return None
    reusar = os.environ.get(f"QA_ESTADO_{rol.upper()}", "")
    if reusar and Path(reusar).exists():
        return reusar
    archivo = OUT / f"estado-{rol}.json"
    cmd = ["node", "scripts/qa/sesion.mjs", CUENTAS[rol], str(archivo), APP]
    if TOKENS[rol]:
        cmd.append(TOKENS[rol])
    subprocess.run(cmd, check=True)
    return str(archivo)


with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    for rol, rutas in RUTAS.items():
        estado = estado_de(rol)
        for tam, (ancho, alto) in TAMANOS.items():
            # bypass_csp: la CSP del sitio no deja inyectar axe-core; solo afecta a esta prueba.
            ctx = browser.new_context(viewport={"width": ancho, "height": alto}, storage_state=estado,
                                      locale="es-CR", timezone_id="America/Costa_Rica", bypass_csp=True)
            page = ctx.new_page()
            if SHARE:
                page.goto(SHARE)
            errores = []
            page.on("pageerror", lambda e: errores.append(f"página: {e}"))
            page.on("console", lambda m: errores.append(f"consola ({m.type}): {m.text}") if m.type == "error" or (m.type == "warning" and "browsing-topics" not in m.text) else None)
            for ruta in rutas:
                errores.clear()
                resp = page.goto(APP + ruta)
                page.wait_for_load_state("networkidle")
                nombre = ruta.strip("/").replace("/", "_").replace("?", "_").replace("=", "-") or "inicio"
                page.screenshot(path=str(OUT / "capturas" / f"{rol}-{tam}-{nombre}.png"), full_page=True)
                if resp is not None and resp.status >= 500:
                    anotar(rol, tam, ruta, f"respondió {resp.status}")
                if estado and "/login" in page.url:
                    anotar(rol, tam, ruta, "mandó a login con sesión abierta")
                desborde = page.evaluate("document.documentElement.scrollWidth - window.innerWidth")
                if desborde > 1:
                    anotar(rol, tam, ruta, f"desborde horizontal de {desborde}px")
                if ruta in RUTAS_404:
                    errores[:] = [e for e in errores if "status of 404" not in e]
                for e in errores[:3]:
                    anotar(rol, tam, ruta, e[:300])
                medida = page.evaluate(MEDIR_JS)
                if medida["lcp"] > LCP_MAX:
                    anotar(rol, tam, ruta, f"LCP de {medida['lcp']} ms (máximo {LCP_MAX})")
                if medida["cls"] > CLS_MAX:
                    anotar(rol, tam, ruta, f"CLS de {medida['cls']} (máximo {CLS_MAX})")
                if AXE.exists():
                    page.add_script_tag(path=str(AXE))
                    violaciones = page.evaluate(
                        "async () => (await axe.run(document, { resultTypes: ['violations'] })).violations"
                        ".filter(v => v.impact === 'critical' || v.impact === 'serious')"
                        ".map(v => `axe ${v.impact}: ${v.id} (${v.nodes.length}) ${v.nodes[0].target.join(' ')}`)")
                    for v in violaciones[:5]:
                        anotar(rol, tam, ruta, v[:300])
                for que in page.evaluate(DISENO_JS, tam == "telefono"):
                    anotar(rol, tam, ruta, que)
                page.keyboard.press("Tab")
                sin_foco = page.evaluate(FOCO_JS)
                if sin_foco:
                    anotar(rol, tam, ruta, sin_foco)
            ctx.close()
        if estado and not os.environ.get(f"QA_ESTADO_{rol.upper()}"):
            Path(estado).unlink(missing_ok=True)
    browser.close()

total = sum(len(r) for r in RUTAS.values()) * len(TAMANOS)
reporte = ["# Humo de QA (webapp-testing / Playwright)", "", f"App: {APP}", "", "## Hallazgos", ""]
reporte += hallazgos or ["Sin hallazgos."]
reporte += ["", f"{total} pantallas recorridas, {len(hallazgos)} hallazgos."]
(OUT / "reporte.md").write_text("\n".join(reporte) + "\n")
print("\n".join(reporte))

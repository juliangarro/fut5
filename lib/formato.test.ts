import { describe, expect, test } from "vitest";
import {
  formatearColones,
  formatearFechaLarga,
  formatearDiaCorto,
  etiquetaEstadoSlot,
  conArticulo,
  conPunto,
  formatearHora,
  formatearHoraCorta,
  formatearHoraEnPunto,
  horasDeAvisoEn12h,
  formatearHoraDeTimestamp,
  formatearRangoHoras,
  iniciales,
} from "./formato";

describe("formatearColones", () => {
  test("usa punto de miles, sin decimales", () => {
    expect(formatearColones(14000)).toBe("₡14.000");
  });

  test("monto sin miles", () => {
    expect(formatearColones(500)).toBe("₡500");
  });

  test("monto en millones", () => {
    expect(formatearColones(1250000)).toBe("₡1.250.000");
  });
});

describe("formatearFechaLarga", () => {
  test("fecha YYYY-MM-DD se interpreta como fecha civil, no como instante UTC", () => {
    // Si se interpretara `new Date("2026-09-16")` como medianoche UTC sin
    // anclar a mediodía, en hora de Costa Rica (UTC-6) caería el 15 en la
    // tarde — el mismo bug D11 documentado en el archivo.
    expect(formatearFechaLarga("2026-09-16")).toBe("miércoles 16 de setiembre");
  });

  test("corrige 'septiembre' de Intl a 'setiembre' (uso local costarricense)", () => {
    expect(formatearFechaLarga("2026-09-20")).toContain("setiembre");
  });
});

describe("formatearDiaCorto", () => {
  test("la fecha de hoy se muestra como 'hoy'", () => {
    expect(formatearDiaCorto("2026-09-18", "2026-09-18")).toBe("hoy");
  });

  test("la fecha de mañana se muestra como 'mañana'", () => {
    expect(formatearDiaCorto("2026-09-19", "2026-09-18")).toBe("mañana");
  });

  test("mañana cruzando fin de mes también se detecta", () => {
    expect(formatearDiaCorto("2026-10-01", "2026-09-30")).toBe("mañana");
  });

  test("una fecha más lejana muestra día corto y número", () => {
    expect(formatearDiaCorto("2026-09-25", "2026-09-18")).toBe("vie 25");
  });

  test("una fecha pasada lleva el mes para que se entienda de cuándo es", () => {
    expect(formatearDiaCorto("2026-11-28", "2026-12-20")).toBe("sáb 28 nov");
  });

  test("una fecha a más de dos semanas lleva el mes", () => {
    expect(formatearDiaCorto("2027-01-08", "2026-12-20")).toBe("vie 8 ene");
  });

  test("cruzando el año, los días antes y después del día 14 se escriben igual", () => {
    expect(formatearDiaCorto("2027-01-02", "2026-12-20")).toBe("sáb 2 ene");
    expect(formatearDiaCorto("2027-01-03", "2026-12-20")).toBe("dom 3 ene");
  });

  test("una fecha de otro año a más de seis meses lleva el año", () => {
    expect(formatearDiaCorto("2025-11-28", "2026-12-20")).toBe("vie 28 nov 2025");
  });

  test("cruzando el año dentro de dos semanas lleva el mes pero no el año", () => {
    expect(formatearDiaCorto("2027-01-01", "2026-12-20")).toBe("vie 1 ene");
  });

  test("dentro de las próximas dos semanas queda corta", () => {
    expect(formatearDiaCorto("2026-12-31", "2026-12-20")).toBe("jue 31");
  });
});

const E = "\u00a0";

describe("horas en 12 h", () => {
  test.each([
    ["00:00:00", "12:00", "a.m."],
    ["05:30", "5:30", "a.m."],
    ["11:59", "11:59", "a.m."],
    ["12:00", "12:00", "p.m."],
    ["13:00", "1:00", "p.m."],
    ["23:30:00", "11:30", "p.m."],
  ])("%s", (iso, hora, periodo) => expect(formatearHora(iso)).toBe(`${hora}${E}${periodo}`));

  test("un rango que cruza el mediodía dice los dos períodos", () =>
    expect(formatearRangoHoras("11:00:00", "12:00:00")).toBe(`11:00${E}a.m.–12:00${E}p.m.`));

  test("horas sueltas de los gráficos", () => {
    expect(formatearHoraCorta(18)).toBe(`6${E}p.m.`);
    expect(formatearHoraCorta(10)).toBe(`10${E}a.m.`);
    expect(formatearHoraEnPunto(0)).toBe(`12:00${E}a.m.`);
  });

  test("la una va en singular; las diez, once y doce no", () => {
    expect(conArticulo(formatearHora("13:33"))).toBe(`la 1:33${E}p.m.`);
    for (const h of ["10:00", "11:00", "12:00", "18:00"]) expect(conArticulo(formatearHora(h))).toMatch(/^las /);
  });

  test("no duplica el punto final", () => {
    expect(conPunto("a las 6:00 p.m.")).toBe("a las 6:00 p.m.");
    expect(conPunto("Norte")).toBe("Norte.");
  });
});

describe("horasDeAvisoEn12h", () => {
  test("pasa a 12 h los avisos guardados en 24 h, sin doble punto", () =>
    expect(horasDeAvisoEn12h("El Sol, lunes 21 de diciembre, 18:00–19:00. Te esperamos.")).toBe(
      `El Sol, lunes 21 de diciembre, 6:00–7:00${E}p.m. Te esperamos.`
    ));

  test("no toca los que ya están en 12 h", () => {
    for (const rango of [["10:00", "11:00"], ["22:00", "23:00"], ["11:00", "12:00"], ["18:00", "19:00"]]) {
      const texto = `El Sol, ${formatearRangoHoras(rango[0], rango[1])} Te esperamos.`;
      expect(horasDeAvisoEn12h(texto)).toBe(texto);
    }
  });
});

describe("formatearHora / formatearRangoHoras", () => {
  test("recorta segundos de una hora HH:MM:SS", () => {
    expect(formatearHora("18:00:00")).toBe(`6:00${E}p.m.`);
  });

  test("deja HH:MM intacto", () => {
    expect(formatearHora("18:00")).toBe(`6:00${E}p.m.`);
  });

  test("arma un rango con el separador en dash", () => {
    expect(formatearRangoHoras("18:00:00", "19:00:00")).toBe(`6:00–7:00${E}p.m.`);
  });
});

describe("formatearHoraDeTimestamp", () => {
  test("convierte un timestamp UTC a hora de Costa Rica (UTC-6)", () => {
    expect(formatearHoraDeTimestamp("2026-09-18T20:00:00Z")).toBe(`2:00${E}p.m.`);
  });

  test("cruza medianoche CR sin cambiar de día en el resultado (solo hora)", () => {
    // 2026-09-19T04:30:00Z = 2026-09-18T22:30 en CR
    expect(formatearHoraDeTimestamp("2026-09-19T04:30:00Z")).toBe(`10:30${E}p.m.`);
  });
});

describe("iniciales", () => {
  test("nombre y apellido -> dos letras", () => {
    expect(iniciales("Julián Garro")).toBe("JG");
  });

  test("nombre con varios apellidos usa el primero y el último", () => {
    expect(iniciales("Julián García Garro")).toBe("JG");
  });

  test("un solo nombre -> primeras dos letras", () => {
    expect(iniciales("Julián")).toBe("JU");
  });

  test("string vacío -> string vacío", () => {
    expect(iniciales("")).toBe("");
  });

  test("espacios extra no rompen el cálculo", () => {
    expect(iniciales("  Julián   Garro  ")).toBe("JG");
  });
});

describe("primeraMayuscula", () => {
  test("pone en mayúscula solo la primera letra", async () => {
    const { primeraMayuscula } = await import("./formato");
    expect(primeraMayuscula("hoy")).toBe("Hoy");
    expect(primeraMayuscula("sáb 19 dic")).toBe("Sáb 19 dic");
  });
});

describe("formatearPuntaje", () => {
  test("usa coma decimal y un decimal", async () => {
    const { formatearPuntaje } = await import("./formato");
    expect(formatearPuntaje(4.5)).toBe("4,5");
    expect(formatearPuntaje(4)).toBe("4,0");
  });
});

describe("etiquetaEstadoSlot", () => {
  test("traduce cada estado del horario a palabras para el dueño", () => {
    expect(etiquetaEstadoSlot("disponible")).toBe("Libre");
    expect(etiquetaEstadoSlot("retenido")).toBe("Apartado");
    expect(etiquetaEstadoSlot("reservado")).toBe("Reservado");
    expect(etiquetaEstadoSlot("bloqueado")).toBe("Bloqueado");
  });
});

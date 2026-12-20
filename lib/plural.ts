// "1 calificación", "2 calificaciones". Con el plural explícito porque el
// español no siempre agrega solo una "s" (calificación → calificaciones).
export function contar(n: number, singular: string, plural = `${singular}s`) {
  return `${n} ${n === 1 ? singular : plural}`;
}

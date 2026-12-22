import { partesHora } from "@/lib/formato";

/** La hora al inicio de un renglón: "6:00" grande y "p.m." abajo, en una columna fija. */
export function HoraFila({ hora }: { hora: string }) {
  const { hora: numero, periodo } = partesHora(hora);
  return (
    <span className="flex w-[54px] shrink-0 flex-col leading-tight">
      <span className="text-[19px] font-bold">{numero}</span> <span className="text-[14px]">{periodo}</span>
    </span>
  );
}

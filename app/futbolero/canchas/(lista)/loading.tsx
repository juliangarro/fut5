import { Skeleton } from "@/components/ui/skeleton";
import { FotoCarga, PantallaCarga } from "@/components/shared/Carga";

export default function CargandoCanchas() {
  return (
    <PantallaCarga className="flex flex-col gap-4 pb-6">
      <div className="flex flex-col gap-3 rounded-b-header bg-card px-5 pt-[52px] pb-5 md:rounded-none md:bg-transparent md:pt-6 md:pb-0">
        <div className="flex h-11 items-center justify-between">
          <h1 className="text-[25px] font-bold">¿Cuándo jugás?</h1>
          <Skeleton className="h-11 w-[104px] rounded-full" />
        </div>
        <div className="grid grid-cols-7 gap-1 md:max-w-[560px] md:gap-2">
          {Array.from({ length: 7 }).map((_, i) => (
            <Skeleton key={i} className="h-[58px] rounded-slot" />
          ))}
        </div>
        <div className="grid grid-cols-3 gap-2 md:flex">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-[42px] rounded-full md:w-[122px]" />
          ))}
        </div>
      </div>
      <Skeleton className="mx-5 h-[22px] w-44" />
      <div className="flex flex-col gap-3.5 px-5">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="flex flex-col gap-3 rounded-card bg-card px-4 py-4 md:flex-row md:items-center md:gap-6">
            <div className="flex items-center gap-3 md:w-[300px]">
              <FotoCarga className="size-14 shrink-0 rounded-thumb" />
              <div className="flex flex-1 flex-col gap-1.5">
                <Skeleton className="h-5 w-2/3" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            </div>
            <div className="grid flex-1 grid-cols-3 gap-2">
              {Array.from({ length: 3 }).map((_, j) => (
                <Skeleton key={j} className="h-12 rounded-slot" />
              ))}
            </div>
          </div>
        ))}
      </div>
    </PantallaCarga>
  );
}

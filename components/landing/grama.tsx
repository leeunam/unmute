import { cn } from "@/lib/utils";

/** O desenho de grama do rodapé do deck (docs/arquitetura.html): uma linha de terra e os fios de capim. */
export function Grama({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 1600 46" preserveAspectRatio="none" className={cn("block h-[46px] w-full", className)}>
      <path d="M0 40 C 260 18, 520 14, 800 22 S 1340 34, 1600 16" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <g stroke="currentColor" strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke">
        <path d="M90 32l8-12M100 31l6-10M240 25l9-13M252 24l6-10M420 19l8-12M432 18l5-9M640 18l9-13M652 18l6-10M880 23l8-12M892 24l5-9M1080 28l9-13M1092 28l6-10M1290 30l8-12M1302 29l5-9M1480 22l9-13M1492 21l6-10" />
      </g>
    </svg>
  );
}

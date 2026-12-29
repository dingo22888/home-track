import Image from "next/image"
import mark from "@/app/icon.svg"

export function Brand() {
  return <span className="inline-flex items-center gap-2.5 align-middle text-xl font-bold tracking-tight text-foreground">
    <Image loading="eager" src={mark} width={34} height={34} alt="" unoptimized />
    <span>Home<span className="text-primary">Track</span></span>
  </span>
}

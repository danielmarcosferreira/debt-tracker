import Image from "next/image";
import { cn } from "@/lib/utils";

export function AppLogo({ size = 64, className }: { size?: number; className?: string }) {
  return (
    <span
      className={cn("block shrink-0 overflow-hidden rounded-[24%] bg-[#17344f]", className)}
      style={{ width: size, height: size }}
    >
      {/* Slightly scaled up to crop the pale fringe around the icon artwork. */}
      <Image
        src="/web-app-manifest-512x512.png"
        alt="DebtTracker"
        width={size}
        height={size}
        className="scale-110 object-cover"
      />
    </span>
  );
}

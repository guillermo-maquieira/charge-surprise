import { useState } from "react";
import {
  Code2,
  Dumbbell,
  Landmark,
  Plug,
  Receipt,
  ShieldCheck,
  Tv,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = {
  Software: Code2,
  Streaming: Tv,
  Utilities: Plug,
  Insurance: ShieldCheck,
  Fitness: Dumbbell,
  Finance: Landmark,
};

type Props = { name: string; category: string; logoUrl: string | null; className?: string };

/** The service's logo, or an icon for its category when there is none or it fails to load. */
export function ServiceLogo({ name, category, logoUrl, className }: Props) {
  const [failed, setFailed] = useState(false);
  const Icon = ICONS[category] ?? Receipt;
  return (
    <span
      className={cn(
        "flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-secondary text-secondary-foreground",
        className,
      )}
    >
      {logoUrl && !failed ? (
        <img
          src={logoUrl}
          alt={`${name} logo`}
          loading="lazy"
          className="size-full object-contain"
          onError={() => setFailed(true)}
        />
      ) : (
        <Icon className="size-5" aria-label={`${category} icon`} />
      )}
    </span>
  );
}

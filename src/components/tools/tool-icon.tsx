import React from "react";
import {
  Calculator,
  Compass,
  Gamepad2,
  Layers,
  LineChart,
  Sparkles,
  Wrench,
} from "lucide-react";
import type { MathToolIconName } from "@/types/database";

export function ToolIcon({
  name,
  className = "h-5 w-5",
}: {
  name: MathToolIconName;
  className?: string;
}) {
  switch (name) {
    case "calculator":
      return <Calculator className={className} />;
    case "line-chart":
      return <LineChart className={className} />;
    case "sparkles":
      return <Sparkles className={className} />;
    case "gamepad-2":
      return <Gamepad2 className={className} />;
    case "compass":
      return <Compass className={className} />;
    case "layers":
      return <Layers className={className} />;
    case "wrench":
    default:
      return <Wrench className={className} />;
  }
}

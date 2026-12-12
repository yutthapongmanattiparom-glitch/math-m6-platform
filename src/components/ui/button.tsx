import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[3px] text-sm font-bold transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-out active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 cursor-pointer",
  {
    variants: {
      variant: {
        default:
          "border-[1.5px] border-[#1E40AF] bg-[#1E40AF] text-white hover:bg-[#1E3A8A]",
        destructive:
          "border-[1.5px] border-destructive bg-destructive text-destructive-foreground hover:bg-[#93000A]",
        outline:
          "border-[1.5px] border-[#2B2D2F] bg-card text-foreground hover:bg-[#ECEEEB]",
        secondary:
          "border-[1.5px] border-[#2B2D2F] bg-[#2B2D2F] text-white hover:opacity-90",
        ghost: "text-muted-foreground hover:bg-[#ECEEEB] hover:text-foreground",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8.5 rounded-[3px] px-3 text-[13px]",
        lg: "h-11 rounded-[3px] px-6",
        icon: "h-9 w-9 rounded-[3px]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };

"use client";

import * as React from "react";
import { forwardRef } from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "red" | "ghost" | "outline" | "text";
  size?: "sm" | "md" | "lg";
  asChild?: boolean;
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "red", size = "md", disabled, asChild, ...props }, ref) => {
    const variants = {
      red: "bg-hsn-red text-white hover:bg-hsn-red-hover transition-colors",
      ghost:
        "bg-hsn-surface hover:bg-hsn-surface-hover text-hsn-text-dim hover:text-white transition-colors",
      outline:
        "border border-hsn-border bg-transparent text-white hover:bg-hsn-red hover:text-white transition-colors",
      text: "text-hsn-text-dim hover:text-white transition-colors",
    };
    const sizes = {
      sm: "px-3 py-1.5 text-sm",
      md: "px-6 py-3 text-sm",
      lg: "px-8 py-4 text-base",
    };

    const base = cn(
      "inline-flex items-center justify-center rounded-md font-medium transition-all disabled:opacity-50 disabled:pointer-events-none",
      variants[variant],
      sizes[size],
      className
    );

    if (asChild) {
      const { children, ...rest } = props;
      const child = React.Children.only(children) as React.ReactElement<any>;
      return React.cloneElement(child, {
        ...rest,
        ...child.props,
        className: cn(base, (child.props as any).className),
        ref,
      });
    }

    return (
      <button
        ref={ref}
        className={base}
        disabled={disabled}
        {...props}
      />
    );
  }
);

Button.displayName = "Button";

export { Button };

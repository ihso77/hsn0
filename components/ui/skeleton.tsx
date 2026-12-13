"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  className?: string;
}

export const Skeleton = React.forwardRef<HTMLDivElement, SkeletonProps>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn("rounded-md bg-hsn-surface", className)}
      {...props}
    />
  )
);
Skeleton.displayName = "Skeleton";

export interface SkeletonCircleProps extends React.HTMLAttributes<HTMLDivElement> {
  className?: string;
  size?: number;
}

export const SkeletonCircle = React.forwardRef<HTMLDivElement, SkeletonCircleProps>(
  ({ className, size = 40, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        "rounded-full bg-hsn-surface",
        `w-${size} h-${size}`,
        className
      )}
      {...props}
    />
  )
);
SkeletonCircle.displayName = "SkeletonCircle";

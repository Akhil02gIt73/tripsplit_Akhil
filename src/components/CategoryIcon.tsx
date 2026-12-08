"use client";

import { Bed, Car, Compass, ShoppingBag, Tag, Utensils } from "lucide-react";
import type { ExpenseCategory } from "@/lib/types";

interface CategoryIconProps {
  category: ExpenseCategory;
  className?: string;
}

export default function CategoryIcon({
  category,
  className = "h-4 w-4",
}: CategoryIconProps) {
  switch (category) {
    case "stay":
      return <Bed className={className} />;
    case "food":
      return <Utensils className={className} />;
    case "transport":
      return <Car className={className} />;
    case "activities":
      return <Compass className={className} />;
    case "shopping":
      return <ShoppingBag className={className} />;
    default:
      return <Tag className={className} />;
  }
}

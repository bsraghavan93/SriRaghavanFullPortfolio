"use client";

interface NumberBallProps {
  number: number | string;
  variant?: "default" | "bonus" | "matched" | "matched-bonus" | "xs-team";
  size?: "sm" | "md" | "lg";
}

const SIZE_CLASSES = {
  sm: "w-7 h-7 text-xs",
  md: "w-9 h-9 text-sm",
  lg: "w-11 h-11 text-base",
};

const VARIANT_CLASSES = {
  default: "bg-white border-2 border-gray-300 text-gray-800 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100",
  bonus: "bg-red-500 text-white border-2 border-red-600",
  matched: "bg-yellow-400 text-gray-900 border-2 border-yellow-500 font-bold",
  "matched-bonus": "bg-orange-500 text-white border-2 border-orange-600 font-bold",
  "xs-team": "bg-blue-600 text-white border-2 border-blue-700 text-[10px] font-bold tracking-tight",
};

export default function NumberBall({ number, variant = "default", size = "md" }: NumberBallProps) {
  return (
    <span
      className={`inline-flex items-center justify-center rounded-full font-semibold select-none shrink-0 ${SIZE_CLASSES[size]} ${VARIANT_CLASSES[variant]}`}
    >
      {number}
    </span>
  );
}

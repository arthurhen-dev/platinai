import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-control font-medium transition-[background-color,border-color,color,scale] duration-150 active:not-disabled:scale-[0.97] disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-cta text-on-cta hover:bg-[color-mix(in_oklab,var(--color-cta)_88%,var(--color-blue))]",
        outline: "border border-edge bg-transparent text-ink hover:bg-raise",
        quiet: "text-ink-2 hover:bg-raise hover:text-ink",
        danger: "border border-rose/40 text-rose hover:bg-rose-deep",
      },
      size: {
        md: "h-10 px-4 text-sm pointer-coarse:h-11",
        sm: "h-9 px-3.5 text-sm pointer-coarse:h-11",
        lg: "h-12 px-6 text-base",
        icon: "size-10 pointer-coarse:size-11",
        "icon-sm": "size-8 pointer-coarse:size-11",
      },
    },
    defaultVariants: { variant: "outline", size: "md" },
  },
);

type Props = React.ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean };

export function Button({ className, variant, size, asChild, type, ...props }: Props) {
  const Comp = asChild ? Slot.Root : "button";
  return <Comp data-botao={variant ?? "outline"} className={cn(buttonVariants({ variant, size }), className)} type={asChild ? undefined : (type ?? "button")} {...props} />;
}

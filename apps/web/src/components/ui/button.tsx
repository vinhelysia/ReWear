import type { ComponentProps } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";

const variants = cva("inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-control px-5 py-2 font-semibold disabled:opacity-50", {
  variants: { variant: {
    primary: "bg-primary text-primary-foreground hover:bg-forest-deep",
    secondary: "bg-secondary text-primary hover:bg-secondary/80",
  } }, defaultVariants: { variant: "primary" },
});
type Props = ComponentProps<"button"> & VariantProps<typeof variants> & { loading?: boolean };
export function Button({ variant, className, children, loading, disabled, type = "button", ...props }: Props) {
  return <button {...props} type={type} disabled={disabled || loading} aria-busy={loading}
    className={cn(variants({ variant }), className)}>
    {loading && <LoaderCircle className="animate-spin" size={18} aria-hidden/>}{children}
  </button>;
}
export function ButtonLink({ children }: { children: React.ReactElement }) {
  return <Slot className={variants()}>{children}</Slot>;
}

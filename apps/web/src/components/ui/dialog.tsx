import * as Dialog from "@radix-ui/react-dialog";
import type { ReactNode, ReactElement } from "react";
import { X } from "lucide-react";

export function Modal({ trigger, title, description, children }: { trigger: ReactElement; title: string; description: string; children: ReactNode }) {
  return <Dialog.Root><Dialog.Trigger asChild>{trigger}</Dialog.Trigger><Dialog.Portal>
    <Dialog.Overlay className="fixed inset-0 z-40 bg-foreground/50"/>
    <Dialog.Content className="fixed z-50 left-1/2 top-1/2 max-h-[90dvh] w-[min(28rem,calc(100%-2rem))] -translate-1/2 overflow-auto rounded-section bg-card p-6">
      <Dialog.Title className="pr-10 text-heading font-semibold">{title}</Dialog.Title>
      <Dialog.Description className="my-4 text-muted-foreground">{description}</Dialog.Description>
      {children}<Dialog.Close className="absolute right-3 top-3 grid size-11 place-items-center" aria-label="Đóng"><X aria-hidden/></Dialog.Close>
    </Dialog.Content></Dialog.Portal></Dialog.Root>;
}

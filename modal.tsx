import React, { useEffect, useRef } from "react";
import { motion, useDragControls, useReducedMotion } from "framer-motion";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";

export function FestiveModal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const organizer = title === "Sign in";
  const controls = useDragControls();
  const trigger = useRef(document.activeElement as HTMLElement);
  const [isMobile, setIsMobile] = React.useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(max-width: 640px)").matches,
  );
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 640px)");
    const onChange = () => setIsMobile(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  const sheetMode = isMobile || organizer;
  const closeSheet = () => {
    if (
      document.querySelector(".organizer[data-dirty=true]") &&
      !window.confirm("Discard your unsaved exchange changes?")
    )
      return;
    close();
  };
  const reduced = useReducedMotion();
  return (
    <Dialog.Root open onOpenChange={(v) => !v && closeSheet()}>
      <Dialog.Portal>
        <Dialog.Overlay className="shade" />
        <Dialog.Content
          asChild
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            if (trigger.current?.isConnected) {
              event.preventDefault();
              trigger.current.focus({ preventScroll: true });
            }
          }}
        >
          <motion.div
            className={
              "sheet" +
              (organizer ? " teamSheet" : title === "Gift picks" ? " giftSheet" : "")
            }
            initial={
              reduced
                ? { opacity: 0 }
                : sheetMode
                  ? { opacity: 0, y: isMobile ? 48 : 24 }
                  : { opacity: 0, scale: 0.96, y: 10 }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={
              reduced
                ? { duration: 0.16 }
                : { type: "spring", duration: 0.36, bounce: 0 }
            }
            drag={sheetMode ? "y" : false}
            dragListener={false}
            dragControls={controls}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.04, bottom: 0.65 }}
            dragMomentum={false}
            onDragEnd={(_, info) => {
              if (
                info.offset.y > 90 ||
                (info.offset.y > 24 && info.velocity.y > 420)
              )
                closeSheet();
            }}
          >
            {sheetMode && (
              <div
                className="grab"
                aria-hidden
                onPointerDown={(e) => controls.start(e)}
              />
            )}
            {!organizer && (
              <div
                className={isMobile ? "sheetHead" : undefined}
                onPointerDown={
                  isMobile ? (e) => controls.start(e) : undefined
                }
              >
                <Dialog.Title>{title}</Dialog.Title>
              </div>
            )}
            <Dialog.Close className="round close" aria-label="Close">
              <X size={18} />
            </Dialog.Close>
            {children}
          </motion.div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

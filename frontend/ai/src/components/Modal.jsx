import {
  useEffect,
  useId,
  useRef,
} from "react";

import { createPortal } from "react-dom";
import { X } from "lucide-react";

export default function Modal({
  open,
  onClose,
  title,
  children,
  maxWidth = "max-w-lg",
}) {
  const titleId = useId();
  const dialogRef = useRef(null);
  const closeRef = useRef(onClose);

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;

    const previousOverflow =
      document.body.style.overflow;

    const previousFocus =
      document.activeElement;

    document.body.style.overflow = "hidden";

    dialogRef.current?.focus();

    const handler = (event) => {
      if (event.key === "Escape") {
        closeRef.current?.();
      }

      if (event.key === "Tab") {
        const elements =
          dialogRef.current?.querySelectorAll(
            'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex="0"]'
          );

        const focusable = Array.from(
          elements || []
        ).filter(
          (element) =>
            element.getClientRects().length > 0
        );

        if (!focusable.length) {
          event.preventDefault();
          return;
        }

        const first = focusable[0];

        const last =
          focusable[focusable.length - 1];

        const outside =
          !dialogRef.current?.contains(
            document.activeElement
          );

        if (
          event.shiftKey &&
          (
            document.activeElement === first ||
            document.activeElement === dialogRef.current ||
            outside
          )
        ) {
          event.preventDefault();
          last.focus();
        } else if (
          !event.shiftKey &&
          (
            document.activeElement === last ||
            outside
          )
        ) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", handler);

    return () => {
      window.removeEventListener(
        "keydown",
        handler
      );

      document.body.style.overflow =
        previousOverflow;

      if (
        previousFocus instanceof HTMLElement &&
        previousFocus.isConnected
      ) {
        previousFocus.focus();
      }
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div
      className="app-modal-overlay fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-black/40 dark:bg-black/70 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`${maxWidth} app-modal-panel w-full min-w-0 glass-strong rounded-t-2xl sm:rounded-2xl animate-slide-up shadow-2xl flex flex-col overflow-hidden outline-none`}
        onClick={(event) =>
          event.stopPropagation()
        }
      >

        {/* Mobile drag indicator */}
        <div className="sm:hidden flex justify-center pt-2 shrink-0">
          <div className="w-9 h-1 rounded-full bg-[var(--text-faint)] opacity-40" />
        </div>

        {/* Modal header */}
        <div className="flex items-center justify-between gap-3 px-4 md:px-6 pt-3 md:pt-6 pb-3 shrink-0">

          <h3
            id={titleId}
            className="text-base md:text-lg font-semibold min-w-0 break-words"
          >
            {title}
          </h3>

          <button
            type="button"
            className="w-[44px] h-[44px] shrink-0 rounded-xl flex items-center justify-center text-soft hover:bg-[var(--surface-hover)]"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={20} />
          </button>

        </div>

        {/* Scrollable modal content */}
        <div className="app-modal-content px-4 md:px-6 overflow-y-auto overscroll-contain flex-1 min-h-0 min-w-0">
          {children}
        </div>

      </div>
    </div>,
    document.body
  );
}
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { create } from "zustand";
import { api, type MediaRow } from "@/lib/api";
import { baseName } from "@/lib/format";
import { queryClient } from "@/lib/queryClient";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/Dialog";
import { PillButton } from "@/components/ui/PillButton";

/**
 * Rename is a WRITE ON DISK, so it lives on one host for the whole app (the
 * context menu only starts it). A per-card dialog would vanish the moment the
 * virtualized grid recycled that card.
 */
interface RenameState {
  row: MediaRow | null;
  openFor: (row: MediaRow) => void;
  close: () => void;
}

export const useRename = create<RenameState>((set) => ({
  row: null,
  openFor: (row) => set({ row }),
  close: () => set({ row: null }),
}));

export function RenameDialog() {
  const { t } = useTranslation();
  const row = useRename((s) => s.row);
  const close = useRename((s) => s.close);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!row) return;
    setName(baseName(row.path));
    setBusy(false);
    // focus and select the STEM only: typing must not eat the extension
    const id = window.setTimeout(() => {
      const el = inputRef.current;
      if (!el) return;
      el.focus();
      const dot = el.value.lastIndexOf(".");
      el.setSelectionRange(0, dot > 0 ? dot : el.value.length);
    }, 30);
    return () => window.clearTimeout(id);
  }, [row]);

  const submit = async () => {
    if (!row || busy) return;
    const next = name.trim();
    if (!next) return;
    if (next === baseName(row.path)) {
      close();
      return;
    }
    setBusy(true);
    try {
      await api.renameMedia(row.id, next);
      await queryClient.invalidateQueries({ queryKey: ["media"] });
      await queryClient.invalidateQueries({ queryKey: ["folders"] });
      toast.success(t("rename.done"));
      close();
    } catch (e) {
      console.error("rename failed", e);
      toast.error(t("rename.failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={row !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t("rename.title")}</DialogTitle>
        </DialogHeader>
        <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.12em] text-ttertiary">
          {t("rename.label")}
        </label>
        <input
          ref={inputRef}
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void submit();
            } else if (e.key === "Escape") {
              e.preventDefault();
              close();
            }
          }}
          spellCheck={false}
          autoComplete="off"
          className="h-11 w-full rounded-control bg-surface-2 px-3 font-mono text-[13px] text-tprimary outline-none ring-1 ring-transparent transition-[box-shadow] duration-[160ms] focus:ring-accent"
        />
        <p className="mt-2 text-[12px] leading-snug text-ttertiary">{t("rename.hint")}</p>
        <div className="mt-6 flex items-center justify-end gap-3">
          <PillButton variant="ghost" onClick={close}>
            {t("rename.cancel")}
          </PillButton>
          <PillButton variant="primary" disabled={busy || !name.trim()} onClick={() => void submit()}>
            {t("rename.save")}
          </PillButton>
        </div>
      </DialogContent>
    </Dialog>
  );
}

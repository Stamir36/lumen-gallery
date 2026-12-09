import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import { invoke } from "@tauri-apps/api/core";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Clipboard, Eye, FolderOpen, FolderX, Star } from "lucide-react";
import { api, type FolderRow } from "@/lib/api";
import { tauriAvailable } from "@/lib/assets";
import { setFolderFavorite } from "@/lib/mediaActions";
import { useFavoriteFolders } from "@/lib/queries";
import { useContextMenu } from "@/state/contextMenu";

/**
 * Right-click menu for a folder row or card: open, reveal in Explorer, copy the
 * path, and EXCLUDE the subtree from the library and from every future scan
 * (FIX 5). Shared by the explorer tree and the folder cards so the same gesture
 * always offers the same actions — the tree used to be a dead end with no menu
 * at all, which is where most users meet a folder first.
 */
export function useFolderMenu(rootId: number) {
  const { t } = useTranslation();
  const openMenu = useContextMenu((s) => s.openMenu);
  const qc = useQueryClient();
  // shared cache: the same list paints the stars in the tree and the cards
  const favorites = useFavoriteFolders();

  return useCallback(
    (
      e: React.MouseEvent,
      folder: Pick<FolderRow, "path" | "name">,
      onOpen: () => void,
      countLabel?: string,
    ) => {
      e.preventDefault();
      e.stopPropagation();

      const favorite = (favorites.data ?? []).some(
        (f) => f.rootId === rootId && f.path === folder.path,
      );

      /** hide the whole subtree from the library and from the next scan */
      const exclude = () => {
        void api
          .excludeFolder(rootId, folder.path)
          .then(async () => {
            toast.success(t("menu.folder_excluded", { name: folder.name }));
            await qc.invalidateQueries();
          })
          .catch((err) => {
            console.error("exclude folder failed", err);
            toast.error(String(err));
          });
      };

      openMenu({
        x: e.clientX,
        y: e.clientY,
        title: folder.name,
        mono: countLabel ? `${countLabel} · ${folder.path}` : folder.path,
        sections: [
          {
            id: "folder",
            items: [
              {
                id: "open",
                label: t("menu.folder_open"),
                icon: <Eye size={15} />,
                onSelect: onOpen,
              },
              {
                id: "fav",
                label: favorite ? t("menu.folder_unfavorite") : t("menu.folder_favorite"),
                icon: <Star size={15} />,
                onSelect: () => void setFolderFavorite(rootId, folder.path, !favorite),
              },
              {
                id: "explorer",
                label: t("menu.folder_explorer"),
                icon: <FolderOpen size={15} />,
                disabled: !tauriAvailable(),
                onSelect: () => {
                  void invoke("reveal_path", { path: folder.path }).catch((err) =>
                    toast.error(String(err)),
                  );
                },
              },
              {
                id: "copy",
                label: t("menu.copy_path"),
                icon: <Clipboard size={15} />,
                onSelect: () => {
                  void navigator.clipboard
                    .writeText(folder.path)
                    .then(() => toast.success(t("menu.copied")))
                    .catch(() => toast.error(t("menu.copy_failed")));
                },
              },
            ],
          },
          {
            id: "danger",
            items: [
              {
                id: "exclude",
                label: t("menu.folder_exclude"),
                icon: <FolderX size={15} />,
                danger: true,
                onSelect: exclude,
              },
            ],
          },
        ],
      });
    },
    [favorites.data, openMenu, qc, rootId, t],
  );
}

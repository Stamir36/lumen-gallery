import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowUp,
  Clock,
  CornerDownLeft,
  Film,
  Folder,
  FolderTree,
  Grid2x2,
  Heart,
  Image as ImageIcon,
  Images,
  LayoutGrid,
  Loader2,
  Search,
  Settings,
  Trash2,
} from "lucide-react";
import { api, type MediaRow } from "@/lib/api";
import { formatDuration } from "@/lib/format";
import { getDb } from "@/lib/db";
import { baseName } from "@/lib/format";
import { useFavoriteFolders } from "@/lib/queries";
import { thumbSrc } from "@/lib/thumbs";
import { cn } from "@/lib/utils";
import { useRootsStore } from "@/state/library";
import { useLibraryUi, type SmartView } from "@/state/library-ui";
import { useViewer } from "@/state/viewer";

/**
 * Ctrl+K — ONE PLACE TO GO ANYWHERE.
 *
 * Three sources, ranked in this order:
 *  - actions: the views, the two browse modes, the two explorer layouts,
 *    Settings — the same destinations the sidebar has, without the mouse;
 *  - folders: every folder under every root, indexed from the media paths in
 *    one local SQL read (cached 5 minutes, refreshed when a scan bumps
 *    `dataVersion`) — no new Rust command, no network;
 *  - files: the SAME `list_media` query the grid uses (`q`), so the palette
 *    finds exactly what the search field finds, and Enter opens the viewer
 *    with the results as its queue.
 */
interface Item {
  id: string;
  label: string;
  hint?: string;
  /** what a query is matched against besides the visible label */
  keywords?: string;
  group: "action" | "folder" | "media";
  icon: React.ReactNode;
  thumb?: string | null;
  run: () => void;
}

interface FolderHit {
  rootId: number;
  rootLabel: string;
  path: string;
  name: string;
}

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const roots = useRootsStore((s) => s.roots);
  const dataVersion = useLibraryUi((s) => s.dataVersion);
  const [q, setQ] = useState("");
  /** debounced + lowercased query: one search per pause, not per keystroke */
  const [needle, setNeedle] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const activeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setQ("");
    setNeedle("");
    setActive(0);
    const id = window.setTimeout(() => inputRef.current?.focus(), 40);
    return () => window.clearTimeout(id);
  }, [open]);

  useEffect(() => {
    const id = window.setTimeout(() => setNeedle(q.trim().toLocaleLowerCase()), 180);
    return () => window.clearTimeout(id);
  }, [q]);

  // folder index: every ancestor folder of every file, in one read; the
  // palette opens rarely, so a 5-minute cache is enough
  const folderIndex = useQuery({
    queryKey: ["palette-folders", roots.map((r) => `${r.id}:${r.path}`).join("|"), dataVersion],
    enabled: open && roots.length > 0,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<FolderHit[]> => {
      const db = await getDb();
      const rows = await db.select<{ root_id: number; path: string }[]>(
        "SELECT root_id, path FROM media WHERE trashed = 0 AND excluded = 0",
      );
      const byId = new Map(roots.map((r) => [r.id, r]));
      const seen = new Set<string>();
      const folders: FolderHit[] = [];
      for (const row of rows) {
        const root = byId.get(row.root_id);
        if (!root) continue;
        const base = root.path.replace(/[\\/]+$/, "");
        if (!row.path.startsWith(base)) continue;
        const rest = row.path.slice(base.length).replace(/^[\\/]+/, "");
        const parts = rest.split(/[\\/]/).filter(Boolean);
        if (parts.length < 2) continue;
        const sep = base.includes("\\") ? "\\" : "/";
        let path = base;
        for (let i = 0; i < parts.length - 1; i += 1) {
          path = `${path}${sep}${parts[i]}`;
          const key = `${root.id}:${path}`;
          if (seen.has(key)) continue;
          seen.add(key);
          folders.push({
            rootId: root.id,
            rootLabel: root.label || root.path,
            path,
            name: parts[i],
          });
        }
      }
      return folders;
    },
  });

  // the same search the grid runs: palette results ARE grid results
  const mediaSearch = useQuery({
    queryKey: ["palette-media", needle],
    enabled: open && needle.length >= 2,
    staleTime: 30_000,
    queryFn: () =>
      api.listMedia({ limit: 6, q: needle, filter: "all", sort: "date", desc: true }),
  });
  const files: MediaRow[] = needle.length >= 2 ? (mediaSearch.data ?? []) : [];
  const favorites = useFavoriteFolders(open);

  const items = useMemo(() => {
    const matched = (label: string, keywords?: string) =>
      !needle || label.toLocaleLowerCase().includes(needle) || (keywords ?? "").includes(needle);

    const ui = useLibraryUi.getState();
    const goSmart = (id: SmartView) => () => {
      ui.setBrowse("gallery");
      ui.setRoute({ kind: "smart", id });
    };
    const openFolderAt = (rootId: number, path: string) => {
      ui.setBrowse("explorer");
      ui.openRoot(rootId);
      ui.openFolder(path);
    };

    const allActions: Item[] = [
      {
        id: "smart:all",
        label: t("sidebar.all"),
        hint: t("palette.hint_view"),
        keywords: "all все медиатека library",
        group: "action",
        icon: <Images size={15} />,
        run: goSmart("all"),
      },
      {
        id: "smart:images",
        label: t("sidebar.images"),
        hint: t("palette.hint_view"),
        keywords: "photos images фото",
        group: "action",
        icon: <ImageIcon size={15} />,
        run: goSmart("images"),
      },
      {
        id: "smart:videos",
        label: t("sidebar.videos"),
        hint: t("palette.hint_view"),
        keywords: "video videos видео",
        group: "action",
        icon: <Film size={15} />,
        run: goSmart("videos"),
      },
      {
        id: "smart:favorites",
        label: t("sidebar.favorites"),
        hint: t("palette.hint_view"),
        keywords: "favorites избранное",
        group: "action",
        icon: <Heart size={15} />,
        run: goSmart("favorites"),
      },
      {
        id: "smart:recents",
        label: t("sidebar.recents"),
        hint: t("palette.hint_view"),
        keywords: "latest recents недавние",
        group: "action",
        icon: <Clock size={15} />,
        run: goSmart("recents"),
      },
      {
        id: "smart:trash",
        label: t("sidebar.trash"),
        hint: t("palette.hint_view"),
        keywords: "deleted корзина",
        group: "action",
        icon: <Trash2 size={15} />,
        run: goSmart("trash"),
      },
      ...(roots.length > 0
        ? [
            {
              id: "folders",
              label: t("sidebar.folders"),
              hint: t("palette.hint_folders"),
              keywords: "folders папки folders view",
              group: "action" as const,
              icon: <Folder size={15} />,
              run: () => {
                ui.setBrowse("explorer");
                const current = ui.route;
                const id = current.kind === "root" ? current.rootId : roots[0].id;
                ui.openRoot(id);
              },
            },
          ]
        : []),
      {
        id: "layout:tree",
        label: t("explorer.layout_tree"),
        hint: t("palette.hint_layout"),
        keywords: "tree layout дерево раскладка",
        group: "action",
        icon: <FolderTree size={15} />,
        run: () => {
          ui.setBrowse("explorer");
          ui.setExplorerLayout("tree");
        },
      },
      {
        id: "layout:grid",
        label: t("explorer.layout_grid"),
        hint: t("palette.hint_layout"),
        keywords: "cards layout плитки карточки",
        group: "action",
        icon: <Grid2x2 size={15} />,
        run: () => {
          ui.setBrowse("explorer");
          ui.setExplorerLayout("grid");
        },
      },
      {
        id: "browse:gallery",
        label: t("browse.gallery"),
        hint: t("palette.hint_mode"),
        keywords: "gallery галерея",
        group: "action",
        icon: <LayoutGrid size={15} />,
        run: () => {
          ui.clearSelection();
          ui.setBrowse("gallery");
        },
      },
      {
        id: "browse:explorer",
        label: t("browse.explorer"),
        hint: t("palette.hint_mode"),
        keywords: "explorer проводник",
        group: "action",
        icon: <Folder size={15} />,
        run: () => {
          ui.clearSelection();
          ui.setBrowse("explorer");
        },
      },
      {
        id: "settings",
        label: t("palette.settings"),
        hint: t("palette.hint_settings"),
        keywords: "settings настройки preferences",
        group: "action",
        icon: <Settings size={15} />,
        run: () => navigate("/settings"),
      },
    ];
    const actions = allActions.filter((a) => matched(a.label, a.keywords));

    // folders: the indexed tree + pinned folders (the latter read from cache)
    const seen = new Set<string>();
    const folderItems: Item[] = [];
    const pushFolder = (f: FolderHit, stars: boolean) => {
      const key = `${f.rootId}:${f.path}`;
      if (seen.has(key)) return;
      seen.add(key);
      folderItems.push({
        id: `folder:${key}`,
        label: f.name,
        hint: `${f.rootLabel} · ${f.path}`,
        keywords: f.path.toLocaleLowerCase(),
        group: "folder",
        icon: stars ? <Heart size={15} /> : <Folder size={15} />,
        run: () => openFolderAt(f.rootId, f.path),
      });
    };
    if (!needle) {
      for (const f of favorites.data ?? []) {
        pushFolder(
          { rootId: f.rootId, rootLabel: f.rootLabel, path: f.path, name: f.name },
          true,
        );
      }
    } else {
      for (const f of favorites.data ?? []) {
        if (
          f.name.toLocaleLowerCase().includes(needle) ||
          f.path.toLocaleLowerCase().includes(needle)
        ) {
          pushFolder(
            { rootId: f.rootId, rootLabel: f.rootLabel, path: f.path, name: f.name },
            true,
          );
        }
      }
    }
    if (needle) {
      const index = [...(folderIndex.data ?? [])]
        .filter(
          (f) =>
            f.name.toLocaleLowerCase().includes(needle) ||
            f.path.toLocaleLowerCase().includes(needle),
        )
        .sort((a, b) => a.name.length - b.name.length)
        .slice(0, 8);
      for (const f of index) pushFolder(f, false);
    }
    const mediaItems: Item[] = files.map((row, i) => ({
      id: `media:${row.id}`,
      label: baseName(row.path),
      hint: [formatDuration(row.durationMs), row.ext.toUpperCase()]
        .filter(Boolean)
        .join(" · "),
      keywords: row.path.toLocaleLowerCase(),
      group: "media",
      icon: row.kind === "video" ? <Film size={15} /> : <ImageIcon size={15} />,
      thumb: row.thumbPath ? thumbSrc(row.thumbPath) : null,
      run: () => useViewer.getState().openAt(files, i, "internal"),
    }));

    return {
      actions,
      folders: folderItems,
      media: mediaItems,
    };
  }, [needle, t, favorites.data, folderIndex.data, files, navigate, roots]);

  const groups = useMemo(
    () =>
      [
        { id: "action" as const, title: t("palette.group_actions"), items: items.actions },
        { id: "folder" as const, title: t("palette.group_folders"), items: items.folders },
        { id: "media" as const, title: t("palette.group_files"), items: items.media },
      ].filter((g) => g.items.length > 0),
    [items, t],
  );
  const flat = useMemo(() => groups.flatMap((g) => g.items), [groups]);

  useEffect(() => {
    if (active >= flat.length) setActive(0);
  }, [active, flat.length]);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest" });
  }, [active]);

  if (!open) return null;

  const choose = (item: Item) => {
    onClose();
    item.run();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => (flat.length ? (a + 1) % flat.length : 0));
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (flat.length ? (a - 1 + flat.length) % flat.length : 0));
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      const item = flat[active];
      if (item) choose(item);
    }
  };

  const busy = folderIndex.isFetching || mediaSearch.isFetching;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={reduced ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14, ease: "easeOut" }}
          className="fixed inset-0 z-[240] flex items-start justify-center bg-black/55 px-6 pt-[13vh] backdrop-blur-[3px]"
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={reduced ? false : { y: -10, scale: 0.985 }}
            animate={{ y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { y: -10, scale: 0.985 }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
            role="dialog"
            aria-modal="true"
            aria-label={t("palette.title")}
            onKeyDown={onKeyDown}
            className="w-full max-w-[660px] overflow-hidden rounded-[22px] bg-surface-2/95 shadow-[0_32px_120px_rgba(0,0,0,.65),inset_0_1px_0_rgba(255,255,255,.07)] ring-1 ring-white/10"
          >
            {/* search field: the whole point of the surface */}
            <div className="flex h-14 items-center gap-3 border-b border-hairline px-5">
              <Search size={16} className="shrink-0 text-ttertiary" />
              <input
                ref={inputRef}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={t("palette.placeholder")}
                spellCheck={false}
                autoComplete="off"
                className="min-w-0 flex-1 bg-transparent text-[15px] text-tprimary outline-none placeholder:text-ttertiary"
              />
              {busy ? (
                <Loader2 size={14} className="shrink-0 animate-spin text-ttertiary" />
              ) : (
                <kbd className="shrink-0 rounded-[6px] border border-hairline bg-white/[.04] px-1.5 py-0.5 font-mono text-[10px] text-ttertiary">
                  Esc
                </kbd>
              )}
            </div>

            {flat.length === 0 ? (
              <div className="flex flex-col items-center gap-1.5 px-6 py-10 text-center">
                <Search size={18} className="text-ttertiary opacity-60" />
                <p className="text-[13px] text-tsecondary">{t("palette.empty")}</p>
                <p className="font-mono text-[10px] text-ttertiary">{t("palette.empty_hint")}</p>
              </div>
            ) : (
              <div className="max-h-[52vh] overflow-y-auto p-2">
                {groups.map((group) => (
                  <div key={group.id}>
                    <p className="flex items-center gap-2 px-3 pb-1 pt-2.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-ttertiary">
                      {group.title}
                      <span className="opacity-60">{group.items.length}</span>
                    </p>
                    {group.items.map((item) => {
                      const at = flat.indexOf(item);
                      const isActive = at === active;
                      return (
                        <button
                          key={item.id}
                          ref={isActive ? activeRef : undefined}
                          type="button"
                          onPointerMove={() => setActive(at)}
                          onClick={() => choose(item)}
                          className={cn(
                            "group flex w-full items-center gap-3 rounded-[12px] px-3 py-2 text-left transition-colors duration-100",
                            isActive ? "bg-white/[.07]" : "hover:bg-white/[.04]",
                          )}
                        >
                          <span
                            className={cn(
                              "flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-[9px] transition-colors duration-100",
                              isActive
                                ? "bg-accent/[.14] text-accent"
                                : "bg-white/[.04] text-tsecondary",
                            )}
                          >
                            {item.thumb ? (
                              <img src={item.thumb} alt="" className="h-full w-full object-cover" />
                            ) : (
                              item.icon
                            )}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13.5px] text-tprimary">
                              {item.label}
                            </span>
                            {item.hint && (
                              <span className="block truncate font-mono text-[10px] text-ttertiary">
                                {item.hint}
                              </span>
                            )}
                          </span>
                          {isActive && (
                            <CornerDownLeft size={13} className="shrink-0 text-accent" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between gap-3 border-t border-hairline px-4 py-2.5 font-mono text-[10px] text-ttertiary">
              <span className="flex items-center gap-3">
                <span className="flex items-center gap-1">
                  <ArrowUp size={11} />
                  <ArrowDown size={11} />
                  {t("palette.move")}
                </span>
                <span className="flex items-center gap-1">
                  <CornerDownLeft size={11} />
                  {t("palette.open")}
                </span>
              </span>
              <span className="truncate">{t("palette.local")}</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

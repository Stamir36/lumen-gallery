import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronRight, ChevronsDownUp, Folder, HardDrive, RefreshCw, Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatCount, type FolderRow } from "@/lib/api";
import { useFavoriteFolders, useFolders } from "@/lib/queries";
import { setFolderFavorite } from "@/lib/mediaActions";
import { useLibraryUi } from "@/state/library-ui";
import { useFolderMenu } from "./useFolderMenu";

/**
 * File-manager tree (explorer mode): one library root, lazily expanded.
 * Children come from the same `list_folders` query the shelf uses — counts are
 * recursive for the subtree, so a node reads like "3 412" without opening it.
 *
 * The tree is a PANEL, not a bare column: a header ("Folders" + collapse-all),
 * a real empty/loading state, parent-only chevrons (a leaf used to open an empty
 * level) and a star per row, because a folder is exactly the thing a user wants
 * to pin. Layout-specific insets live in App (zen/editorial float it as a card).
 */
export function FolderTree({
  rootId,
  rootPath,
  rootLabel,
  className,
}: {
  rootId: number;
  rootPath: string;
  rootLabel: string;
  className?: string;
}) {
  const { t } = useTranslation();
  const current = useLibraryUi((s) => (s.route.kind === "root" ? s.route.dir : null));
  const openFolder = useLibraryUi((s) => s.openFolder);
  const [open, setOpen] = useState<Set<string>>(() => new Set([rootPath]));
  const scroller = useRef<HTMLDivElement>(null);

  // pinned folders: one cached list, shared with the cards and the Favourites view
  const favorites = useFavoriteFolders();
  const favSet = useMemo(
    () => new Set((favorites.data ?? []).map((f) => `${f.rootId}:${f.path}`)),
    [favorites.data],
  );
  const toggleFavorite = (folder: FolderRow) =>
    void setFolderFavorite(
      rootId,
      folder.path,
      !favSet.has(`${rootId}:${folder.path}`),
    );

  // the tree always reveals the folder that the contents pane is showing
  useEffect(() => {
    if (!current) return;
    const sep = current.includes("\\") ? "\\" : "/";
    const parts = current.split(sep);
    setOpen((prev) => {
      const next = new Set(prev);
      let acc = parts[0] ?? "";
      if (acc) next.add(acc);
      for (const part of parts.slice(1)) {
        acc = acc ? `${acc}${sep}${part}` : part;
        next.add(acc);
      }
      return next;
    });
  }, [current]);

  // a deep active folder can sit below the fold after a jump from breadcrumbs
  useEffect(() => {
    scroller.current
      ?.querySelector<HTMLElement>('[data-current="true"]')
      ?.scrollIntoView({ block: "nearest" });
  }, [current]);

  /** keep only the branch to the open folder — the root row stays reachable */
  const collapseAll = () => {
    const keep = new Set<string>();
    if (current) {
      const sep = current.includes("\\") ? "\\" : "/";
      let acc = "";
      for (const part of current.split(sep)) {
        acc = acc ? `${acc}${sep}${part}` : part;
        if (acc) keep.add(acc);
      }
    }
    setOpen(keep);
  };

  /**
   * Arrow keys walk the visible rows (↑/↓/Home/End), → expands or steps into a
   * folder, ← collapses or steps out to the parent. Without this the tree was
   * a mouse-only surface and the grid's global arrow handler stole the keys as
   * soon as a row had focus.
   */
  const onTreeKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const rows = Array.from(
      scroller.current?.querySelectorAll<HTMLElement>("[data-tree-row]") ?? [],
    );
    const active = document.activeElement as HTMLElement | null;
    const idx = rows.findIndex((r) => r.contains(active));
    if (idx < 0) return;

    const focusRow = (i: number) => {
      const target = rows[Math.max(0, Math.min(rows.length - 1, i))];
      target?.querySelector<HTMLElement>("[data-tree-name]")?.focus();
    };
    const row = rows[idx];

    if (e.key === "ArrowDown") {
      e.preventDefault();
      focusRow(idx + 1);
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      focusRow(idx - 1);
      return;
    }
    if (e.key === "Home") {
      e.preventDefault();
      focusRow(0);
      return;
    }
    if (e.key === "End") {
      e.preventDefault();
      focusRow(rows.length - 1);
      return;
    }
    if (e.key === "ArrowRight") {
      e.preventDefault();
      if (row.dataset.expanded !== "true" && row.dataset.hasChildren === "true") {
        togglePath(row.dataset.path ?? "", setOpen);
      } else {
        focusRow(idx + 1);
      }
      return;
    }
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      if (row.dataset.expanded === "true") {
        togglePath(row.dataset.path ?? "", setOpen);
        return;
      }
      const depth = Number(row.dataset.depth ?? 0);
      for (let i = idx - 1; i >= 0; i -= 1) {
        if (Number(rows[i].dataset.depth) < depth) {
          focusRow(i);
          break;
        }
      }
    }
  };

  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <div className="flex h-8 shrink-0 items-center gap-2 px-3">
        <span className="min-w-0 flex-1 truncate font-mono text-[10px] uppercase tracking-[0.14em] text-ttertiary">
          {t("explorer.folders")}
        </span>
        <button
          type="button"
          onClick={collapseAll}
          aria-label={t("explorer.collapse_all")}
          title={t("explorer.collapse_all")}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[7px] text-ttertiary transition-colors hover:bg-white/[.06] hover:text-tprimary"
        >
          <ChevronsDownUp size={13} />
        </button>
      </div>

      <div
        ref={scroller}
        data-folder-tree
        onKeyDown={onTreeKeyDown}
        className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-2 pb-2"
      >
        <TreeRow
          path={rootPath}
          label={rootLabel}
          icon={<HardDrive size={14} />}
          depth={0}
          expanded={open.has(rootPath)}
          active={current === null}
          hasChildren
          onToggle={() => togglePath(rootPath, setOpen)}
          onOpen={() => openFolder(null)}
        />
        {open.has(rootPath) && (
          <TreeLevel
            rootId={rootId}
            dir={rootPath}
            depth={1}
            open={open}
            toggle={(path) => togglePath(path, setOpen)}
            current={current}
            openFolder={openFolder}
            favSet={favSet}
            onToggleFavorite={toggleFavorite}
            showEmpty
          />
        )}
      </div>
    </div>
  );
}

/** one-line expand/collapse for a path */
function togglePath(path: string, setOpen: React.Dispatch<React.SetStateAction<Set<string>>>) {
  setOpen((prev) => {
    const next = new Set(prev);
    if (next.has(path)) next.delete(path);
    else next.add(path);
    return next;
  });
}

function TreeLevel({
  rootId,
  dir,
  depth,
  open,
  toggle,
  current,
  openFolder,
  favSet,
  onToggleFavorite,
  showEmpty = false,
}: {
  rootId: number;
  dir: string;
  depth: number;
  open: Set<string>;
  toggle: (path: string) => void;
  current: string | null;
  openFolder: (dir: string | null) => void;
  favSet: Set<string>;
  onToggleFavorite: (folder: FolderRow) => void;
  showEmpty?: boolean;
}) {
  const { t } = useTranslation();
  const { data, error, isPending, refetch } = useFolders(rootId, dir, true);
  const onFolderMenu = useFolderMenu(rootId);

  if (error) {
    return (
      <div
        className="flex items-center gap-2 py-1.5 pr-2 font-mono text-[10px] text-ttertiary"
        style={{ paddingLeft: 10 + depth * 12 }}
      >
        <span className="min-w-0 flex-1 truncate">{t("explorer.load_failed")}</span>
        <button
          type="button"
          onClick={() => void refetch()}
          aria-label={t("grid.retry")}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[7px] hover:bg-white/[.06] hover:text-tprimary"
        >
          <RefreshCw size={12} />
        </button>
      </div>
    );
  }

  // expanding is instant: a level that has not loaded yet shows skeleton rows
  // instead of a blank hole (the old tree simply rendered nothing)
  if (isPending || !data) {
    return (
      <div className="flex flex-col gap-1 py-1" aria-hidden>
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="shimmer-bg h-5 rounded-[7px] bg-white/[.04]"
            style={{ marginLeft: 8 + depth * 12 + i * 14, marginRight: 8 }}
          />
        ))}
      </div>
    );
  }

  if (data.length === 0) {
    if (!showEmpty) return null;
    return (
      <p
        className="py-1 pr-3 font-mono text-[10px] uppercase tracking-[0.08em] text-ttertiary opacity-70"
        style={{ paddingLeft: 10 + depth * 12 }}
      >
        {t("explorer.no_subfolders")}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-px">
      {data.map((folder) => {
        const active = current === folder.path;
        return (
          <div
            key={folder.path}
            onContextMenu={(e) =>
              onFolderMenu(
                e,
                folder,
                () => openFolder(folder.path),
                t("counts.media", { count: folder.count }),
              )
            }
          >
            <TreeRow
              path={folder.path}
              label={folder.name}
              icon={<Folder size={14} />}
              depth={depth}
              count={folder.count}
              expanded={open.has(folder.path)}
              active={active}
              hasChildren={folder.hasChildren}
              favorite={favSet.has(`${rootId}:${folder.path}`)}
              onToggle={() => toggle(folder.path)}
              onOpen={() => openFolder(folder.path)}
              onToggleFavorite={() => onToggleFavorite(folder)}
            />
            {open.has(folder.path) && folder.hasChildren && (
              <TreeLevel
                rootId={rootId}
                dir={folder.path}
                depth={depth + 1}
                open={open}
                toggle={toggle}
                current={current}
                openFolder={openFolder}
                favSet={favSet}
                onToggleFavorite={onToggleFavorite}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

function TreeRow({
  path,
  label,
  icon,
  depth,
  count,
  expanded,
  active,
  hasChildren,
  favorite = false,
  onToggle,
  onOpen,
  onToggleFavorite,
}: {
  path: string;
  label: string;
  icon: React.ReactNode;
  depth: number;
  count?: number;
  expanded: boolean;
  active: boolean;
  hasChildren: boolean;
  favorite?: boolean;
  onToggle: () => void;
  onOpen: () => void;
  onToggleFavorite?: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div
      data-current={active ? "true" : undefined}
      data-tree-row
      data-path={path}
      data-depth={depth}
      data-expanded={expanded}
      data-has-children={hasChildren}
      className={cn(
        "group relative flex h-7 items-center rounded-[8px] transition-colors duration-[140ms]",
        active
          ? "bg-accent/[.12] text-tprimary"
          : "text-tsecondary hover:bg-white/[.05] hover:text-tprimary",
      )}
      style={{ paddingLeft: 2 + depth * 12 }}
    >
      {/* active marker: a bar, not a fully saturated row */}
      {active && (
        <span
          aria-hidden
          className="absolute inset-y-1.5 left-0 w-[2px] rounded-full bg-accent"
        />
      )}
      <button
        type="button"
        aria-label={expanded ? t("explorer.collapse") : t("explorer.expand")}
        title={expanded ? t("explorer.collapse") : t("explorer.expand")}
        onClick={onToggle}
        tabIndex={hasChildren ? 0 : -1}
        aria-hidden={!hasChildren}
        className={cn(
          "flex h-6 w-5 shrink-0 items-center justify-center rounded-[6px] text-ttertiary",
          hasChildren
            ? "transition-colors hover:text-tprimary"
            : "pointer-events-none justify-center",
        )}
      >
        {hasChildren ? (
          <ChevronRight
            size={13}
            className={cn("transition-transform duration-[140ms] ease-out", expanded && "rotate-90")}
          />
        ) : (
          <span className="block h-[3px] w-[3px] rounded-full bg-current opacity-40" />
        )}
      </button>

      <button
        type="button"
        data-tree-name
        onClick={onOpen}
        title={label}
        className="flex h-full min-w-0 flex-1 items-center gap-1.5 text-left"
      >
        <span className="shrink-0 text-ttertiary [&_svg]:size-[14px] group-hover:text-tsecondary">
          {icon}
        </span>
        <span className="min-w-0 flex-1 truncate text-[12.5px] leading-none">{label}</span>
      </button>

      {onToggleFavorite && (
        <button
          type="button"
          aria-label={favorite ? t("menu.folder_unfavorite") : t("menu.folder_favorite")}
          aria-pressed={favorite}
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite();
          }}
          className={cn(
            "mr-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] transition-opacity duration-[140ms]",
            favorite
              ? "text-accent opacity-100"
              : "text-ttertiary opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:text-tprimary",
          )}
        >
          <Star size={11} fill={favorite ? "currentColor" : "none"} />
        </button>
      )}

      {count !== undefined && (
        <span className="shrink-0 pr-1.5 font-mono text-[10px] tabular-nums text-ttertiary opacity-80">
          {formatCount(count)}
        </span>
      )}
    </div>
  );
}

import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Folder, Home, Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { type FolderRow } from "@/lib/api";
import { enqueueThumbs, thumbSrc, useThumbStore } from "@/lib/thumbs";
import { useFavoriteFolders, useFolders } from "@/lib/queries";
import { setFolderFavorite } from "@/lib/mediaActions";
import { useLibraryUi } from "@/state/library-ui";
import { useFolderMenu } from "./useFolderMenu";

/**
 * Explorer › GRID layout (S1.9): the subfolders of the open folder as WRAPPING
 * cards above its contents — cover = first cached thumb, else dominant color,
 * else a tonal tile. No tree is rendered in this layout: either the tree or the
 * cards, never both.
 *
 * The strip scrolls on its own (capped height) so a folder with 60 subfolders
 * cannot push the media grid out of the window, and it uses the v2.2 gutter
 * (px-9 = 36px) so the card grid lines up with the media grid below it.
 */
export function FolderGrid({
  rootId,
  rootPath,
  rootLabel,
  dir,
  enabled,
}: {
  rootId: number;
  rootPath: string;
  rootLabel: string;
  dir: string | null;
  enabled: boolean;
}) {
  const { t } = useTranslation();
  const openFolder = useLibraryUi((s) => s.openFolder);
  const { data, error } = useFolders(rootId, dir, enabled);

  useEffect(() => {
    if (error) console.error("list_folders failed:", error);
  }, [error]);

  if (!data) return null;

  const inside = dir !== null && dir.length > 0;
  if (!inside && data.length === 0) return null;

  return (
    <div className="shrink-0 border-b border-hairline">
      {/* WITHOUT this bar a folder opened from the cards had NO way back:
          card mode has neither a tree nor breadcrumbs, so the only exit was
          alt+← that nobody knows about */}
      {inside && <FolderPathBar rootPath={rootPath} rootLabel={rootLabel} dir={dir} />}
      {data.length > 0 && (
        <div className="max-h-[38vh] overflow-y-auto">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(190px,1fr))] gap-4 px-9 py-4">
            {data.map((folder) => (
              <FolderCard
                key={folder.path}
                rootId={rootId}
                folder={folder}
                onOpen={() => openFolder(folder.path)}
                countLabel={t("counts.media", { count: folder.count })}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Back / home / path for a folder opened in the CARD layouts (explorer cards and
 * the gallery folder shelf). The tree has its own hierarchy and breadcrumbs live
 * in the classic top bars; this is the missing way out of a nested folder here.
 * Every ancestor is clickable, the last segment is where you are.
 */
function FolderPathBar({
  rootPath,
  rootLabel,
  dir,
}: {
  rootPath: string;
  rootLabel: string;
  dir: string;
}) {
  const { t } = useTranslation();
  const openFolder = useLibraryUi((s) => s.openFolder);
  const goUp = useLibraryUi((s) => s.goUp);

  const sep = dir.includes("\\") ? "\\" : "/";
  const rootTrim = rootPath.replace(/[\\/]+$/, "");
  const rest = dir.startsWith(rootTrim) ? dir.slice(rootTrim.length) : dir;
  const segments = rest.split(/[\\/]/).filter(Boolean);
  const absolute = (upto: number) =>
    `${rootTrim}${sep}${segments.slice(0, upto).join(sep)}`;

  return (
    <div className="flex h-12 shrink-0 items-center gap-1.5 px-9">
      <button
        type="button"
        onClick={() => goUp(rootPath)}
        aria-label={t("actions.up")}
        title={t("actions.up")}
        className="flex h-8 shrink-0 items-center gap-1.5 rounded-pill bg-white/[.07] pl-2 pr-3 text-[12px] text-tsecondary transition-colors duration-150 hover:bg-white/[.12] hover:text-tprimary"
      >
        <ArrowLeft size={15} />
        {t("actions.back")}
      </button>
      <button
        type="button"
        onClick={() => openFolder(null)}
        aria-label={t("actions.home")}
        title={t("actions.home")}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-pill text-ttertiary transition-colors duration-150 hover:bg-white/[.07] hover:text-tprimary"
      >
        <Home size={14} />
      </button>
      <span aria-hidden className="h-4 w-px shrink-0 bg-hairline" />
      <div className="flex min-w-0 items-center gap-1.5 font-mono text-[11px] tabular-nums">
        <button
          type="button"
          onClick={() => openFolder(null)}
          className="max-w-[160px] truncate rounded-[8px] px-1.5 py-1 text-ttertiary transition-colors duration-150 hover:bg-white/[.06] hover:text-tprimary"
        >
          {rootLabel}
        </button>
        {segments.map((seg, i) => {
          const last = i === segments.length - 1;
          return (
            <span key={absolute(i + 1)} className="flex min-w-0 items-center gap-1.5">
              <span className="text-white/25">{sep === "\\" ? "/" : sep}</span>
              <button
                type="button"
                onClick={() => !last && openFolder(absolute(i + 1))}
                disabled={last}
                aria-current={last ? "location" : undefined}
                className={cn(
                  "max-w-[200px] truncate rounded-[8px] px-1.5 py-1 transition-colors duration-150",
                  last
                    ? "text-tprimary"
                    : "text-tsecondary hover:bg-white/[.06] hover:text-tprimary",
                )}
              >
                {seg}
              </button>
            </span>
          );
        })}
      </div>
    </div>
  );
}

/** A folder card renders the shelf, the favourites strip and nothing else. */
export type FolderCardData = Pick<
  FolderRow,
  "path" | "name" | "count" | "coverId" | "coverThumb" | "coverColor"
>;

/**
 * The Favourites smart view has no root of its own: pinned folders are shown
 * above the media, across every library. Opening one routes straight to
 * (root, path) — the same route the explorer uses.
 */
export function FavoriteFolderStrip() {
  const { t } = useTranslation();
  const { data, isPending } = useFavoriteFolders();
  const setRoute = useLibraryUi((s) => s.setRoute);

  if (isPending || !data || data.length === 0) return null;

  return (
    <div className="max-h-[38vh] shrink-0 overflow-y-auto border-b border-hairline">
      <div className="flex items-center gap-2 px-9 pt-4">
        <Star size={12} className="text-accent" fill="currentColor" />
        <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ttertiary">
          {t("explorer.favorites_title")}
        </span>
        <span className="font-mono text-[10px] text-ttertiary opacity-60">{data.length}</span>
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(190px,1fr))] gap-4 px-9 py-3">
        {data.map((f) => (
          <FolderCard
            key={`${f.rootId}:${f.path}`}
            rootId={f.rootId}
            folder={{
              path: f.path,
              name: f.name,
              count: f.count,
              coverId: f.coverId,
              coverThumb: f.coverThumb,
              coverColor: f.coverColor,
            }}
            onOpen={() => setRoute({ kind: "root", rootId: f.rootId, dir: f.path })}
            countLabel={t("counts.media", { count: f.count })}
            subLabel={f.rootLabel || f.rootPath}
          />
        ))}
      </div>
    </div>
  );
}

export function FolderCard({
  rootId,
  folder,
  onOpen,
  countLabel,
  subLabel,
}: {
  rootId: number;
  folder: FolderCardData;
  onOpen: () => void;
  countLabel: string;
  /** optional second line ("Switch"): the favourites strip spans libraries */
  subLabel?: string;
}) {
  const { t } = useTranslation();
  const onFolderMenu = useFolderMenu(rootId);
  const favorites = useFavoriteFolders();
  const favorite = (favorites.data ?? []).some(
    (f) => f.rootId === rootId && f.path === folder.path,
  );

  return (
    <div
      onContextMenu={(e) => onFolderMenu(e, folder, onOpen, countLabel)}
      className={cn(
        "hover-lift group relative w-full min-w-0 rounded-card bg-surface-1 p-2.5 text-left",
        // U6 — accent edge-glow under the card on hover: folders felt dead
        // next to media cards; the underline glow is one var, not a new color
        "after:pointer-events-none after:absolute after:inset-x-6 after:bottom-0 after:h-px after:rounded-pill after:bg-accent after:opacity-0 after:shadow-[0_0_12px_var(--accent-soft)] after:transition-opacity after:duration-[160ms] hover:after:opacity-100",
      )}
    >
      {/* full-card target, above the artwork but below the star: nested <button>
          elements are invalid, so the card body is an overlay on a plain div */}
      <button
        type="button"
        onClick={onOpen}
        aria-label={folder.name}
        className="absolute inset-0 z-[1] rounded-card outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
      />

      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[16px]">
        <FolderCover folder={folder} />
      </div>
      <div className="mt-2.5 flex items-center gap-2 px-1 pb-0.5">
        <Folder size={15} className="shrink-0 text-ttertiary" />
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-tprimary">
          {folder.name}
        </span>
      </div>
      <div className="truncate px-1 pb-0.5 font-mono text-[11px] text-ttertiary">
        {countLabel}
        {subLabel ? ` · ${subLabel}` : ""}
      </div>

      <button
        type="button"
        aria-label={favorite ? t("menu.folder_unfavorite") : t("menu.folder_favorite")}
        aria-pressed={favorite}
        onClick={(e) => {
          e.stopPropagation();
          void setFolderFavorite(rootId, folder.path, !favorite);
        }}
        className={cn(
          "absolute right-4 top-4 z-[2] flex h-8 w-8 items-center justify-center rounded-pill transition-all duration-[160ms]",
          "bg-black/45 text-tsecondary backdrop-blur-sm hover:bg-black/70 hover:text-tprimary",
          favorite
            ? "text-accent opacity-100"
            : "opacity-0 group-hover:opacity-100 focus-visible:opacity-100",
        )}
      >
        <Star size={14} fill={favorite ? "currentColor" : "none"} />
      </button>
    </div>
  );
}

function FolderCover({ folder }: { folder: FolderCardData }) {
  // hooks are unconditional: -1 simply never has a cached thumb
  const state = useThumbStore((s) => s.thumbs[folder.coverId ?? -1]);
  // EVERY thumb path goes through thumbSrc (convertFileSrc) — a raw DB path in
  // src= floods DevTools with "Not allowed to load local resource: file:///..."
  const rawPath = state?.path ?? folder.coverThumb ?? null;
  const src = rawPath ? thumbSrc(rawPath) : null;
  const color = state?.color ?? folder.coverColor ?? null;
  /** the cover candidate may itself fail: fall through to a plain surface */
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  useEffect(() => setFailedSrc(null), [src]);

  useEffect(() => {
    // covers are lazy too: only shelves on screen ask for a thumbnail
    if (folder.coverId != null && !folder.coverThumb) {
      enqueueThumbs([folder.coverId]);
    }
  }, [folder.coverId, folder.coverThumb]);

  const imgSrc = src && src !== failedSrc ? src : null;

  return (
    <div
      className="h-full w-full bg-surface-2 transition-transform duration-[160ms] ease-out group-hover:scale-[1.03]"
      style={color ? { backgroundColor: color } : undefined}
    >
      {/* cover chain ends in a tonal surface + folder glyph — never a broken
          image icon; shimmer only while a thumb may still arrive */}
      {imgSrc ? (
        <img
          src={imgSrc}
          alt=""
          draggable={false}
          loading="lazy"
          onError={() => setFailedSrc(src)}
          className={cn("h-full w-full object-cover", !state && !folder.coverThumb && "opacity-0")}
        />
      ) : color ? (
        <div className="h-full w-full" />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-surface-2 text-ttertiary">
          <Folder size={22} strokeWidth={1.5} />
        </div>
      )}
      {!imgSrc && (color || folder.coverId != null) && (
        <div className="shimmer-bg absolute inset-0 opacity-40" />
      )}
    </div>
  );
}

// Tray and file associations are desktop concepts (a tray icon, HKCU). The
// wrapper keeps ONE code path above them: mobile swaps in stubs with the same
// signatures, so the shared files need no `#[cfg]` of their own.
#[cfg(desktop)]
mod assoc;
mod assets;
mod cache;
mod legacy;
#[cfg(not(desktop))]
#[path = "mobile_stubs.rs"]
mod mobile;
#[cfg(desktop)]
mod tray;
// On mobile both desktop modules resolve to the stub, so `tray::…` and
// `assoc::…` below keep working with no cfg at the call sites.
#[cfg(not(desktop))]
use self::mobile as assoc;
#[cfg(not(desktop))]
use self::mobile as tray;

mod commands;
mod db;
mod disk;
mod dupes;
mod media_server;
mod scan;
mod thumbs;
mod volumes;
mod watch;
mod writer;

use tauri::{Emitter, Manager};
use tauri_plugin_sql::{Migration, MigrationKind};

/// Re-registers the debounced rescan watcher for every stored root (S1.11).
/// Only `add_root` used to do this, so after a restart nothing was watched and
/// new files stayed invisible until a manual rescan.
/// Desktop-only plugins, folded in behind one cfg so the builder chain in
/// `run()` stays a single expression on every platform.
///
/// single instance MUST be the first plugin (docs): the callback runs on the
/// PRIMARY instance when a second launch arrives — focus the window and forward
/// any file argument straight to the viewer pipeline (STEP 3). Android/iOS are
/// single-instance by the OS, so the mobile build simply has no such plugin.
#[cfg(desktop)]
fn desktop_plugins(builder: tauri::Builder<tauri::Wry>) -> tauri::Builder<tauri::Wry> {
  builder.plugin(tauri_plugin_single_instance::init(|app, argv, _cwd| {
    use tauri::Manager;
    if let Some(w) = app.get_webview_window("main") {
      let _ = w.show();
      let _ = w.unminimize();
      let _ = w.set_focus();
    }
    // argv[0] is the exe; the first arg that is an existing FILE wins.
    if let Some(file) = argv.iter().skip(1).find(|a| std::path::Path::new(a).is_file()) {
      let _ = tauri::Emitter::emit(app, "open-file", file.clone());
      log::info!("single-instance: forwarded file arg: {file}");
    }
  }))
}

#[cfg(not(desktop))]
fn desktop_plugins(builder: tauri::Builder<tauri::Wry>) -> tauri::Builder<tauri::Wry> {
  builder
}

/// Re-registers the debounced rescan watcher for every stored root (S1.11).
/// Only `add_root` used to do this, so after a restart nothing was watched and
/// new files stayed invisible until a manual rescan.
async fn restore_watchers(handle: &tauri::AppHandle, pool: &sqlx::SqlitePool) {
  let roots: Vec<(i64, String)> = match sqlx::query_as::<_, (i64, String)>(
    "SELECT id, path FROM roots",
  )
  .fetch_all(pool)
  .await
  {
    Ok(rows) => rows,
    Err(e) => {
      log::warn!("could not list roots for watcher restore: {e}");
      return;
    }
  };
  let registry = handle.state::<watch::WatcherRegistry>();
  let mut restored = 0usize;
  for (id, path) in roots {
    let p = std::path::PathBuf::from(&path);
    if !p.is_dir() {
      // ejected drive / missing folder: keep the rows, skip the watcher
      log::warn!("root {id} unreachable at boot, watcher skipped: {path}");
      continue;
    }
    // the scope must know about the root before the first thumbnail request
    assets::allow_dir(handle, &p);
    watch::spawn_watcher(handle.clone(), pool.clone(), &registry, id, p);
    restored += 1;
  }
  log::info!("fs watchers restored: {restored}");
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  let migrations = vec![
    Migration {
      version: 1,
      description: "lumen_v1",
      sql: db::MIGRATION_V1,
      kind: MigrationKind::Up,
    },
    Migration {
      version: 2,
      description: "lumen_v2_offline_flag",
      sql: db::MIGRATION_V2,
      kind: MigrationKind::Up,
    },
    Migration {
      version: 3,
      description: "lumen_v3_thumbnails",
      sql: db::MIGRATION_V3,
      kind: MigrationKind::Up,
    },
    Migration {
      version: 4,
      description: "lumen_v4_thumb_error",
      sql: db::MIGRATION_V4,
      kind: MigrationKind::Up,
    },
    Migration {
      version: 5,
      description: "lumen_v5_thumb_size",
      sql: db::MIGRATION_V5,
      kind: MigrationKind::Up,
    },
    Migration {
      version: 6,
      description: "lumen_v6_watch_progress",
      sql: db::MIGRATION_V6,
      kind: MigrationKind::Up,
    },
    Migration {
      version: 7,
      description: "lumen_v7_watch_progress_ms",
      sql: db::MIGRATION_V7,
      kind: MigrationKind::Up,
    },
    Migration {
      version: 8,
      description: "lumen_v8_folder_exclusions",
      sql: db::MIGRATION_V8,
      kind: MigrationKind::Up,
    },
    Migration {
      version: 9,
      description: "lumen_v9_path_search",
      sql: db::MIGRATION_V9,
      kind: MigrationKind::Up,
    },
    Migration {
      version: 10,
      description: "lumen_v10_favorite_folders",
      sql: db::MIGRATION_V10,
      kind: MigrationKind::Up,
    },
    Migration {
      version: 11,
      description: "lumen_v11_file_created",
      sql: db::MIGRATION_V11,
      kind: MigrationKind::Up,
    },
  ];

  desktop_plugins(tauri::Builder::default())
    .plugin(tauri_plugin_dialog::init())
    .plugin(tauri_plugin_fs::init())
    .plugin(
      tauri_plugin_sql::Builder::default()
        .add_migrations(db::DB_URL, migrations)
        .build(),
    )
    .invoke_handler(tauri::generate_handler![
      commands::get_volumes,
      commands::add_root,
      commands::remove_root,
      commands::list_roots,
      commands::rescan_root,
      commands::rescan_all,
      commands::list_media,
      commands::rename_media,
      commands::list_folders,
      commands::list_favorite_folders,
      commands::set_folder_favorite,
      commands::library_stats,
      commands::library_summary,
      dupes::find_duplicates,
      disk::disk_usage,
      commands::cancel_scan,
      commands::set_tray_mode,
      commands::db_exec,
      commands::thumb_record,
      commands::backend_ready,
      commands::watch_progress,
      commands::save_progress,
      commands::list_excluded,
      commands::exclude_folder,
      commands::restore_folder,
      commands::save_snapshot,
      commands::open_external,
      commands::open_url,
      commands::latest_release_tag,
      commands::open_file,
      commands::open_mini_player,
      commands::mini_return,
      commands::mini_note_position,      commands::cli_args,
      assoc::assoc_status,
      assoc::assoc_register,
      assoc::assoc_unregister,
      assoc::assoc_open_settings,
      commands::check_player,
      commands::reveal_path,
      commands::trash_delete,
      commands::media_url,
      cache::thumbnail_cache_size,
      cache::clear_thumbnail_cache,
      thumbs::generate_thumbs,
    ])
    .manage(tray::TrayMode::default())
    .manage(watch::WatcherRegistry::default())
    .manage(thumbs::ThumbEngine::default())
    .manage(commands::BackendState::default())
    .manage(commands::MiniPlayerState::default())
    .on_window_event(|window, event| {
      // BACKGROUND MODE (opt-in, Settings › System): only when the user armed
      // it does the close request park the app in the tray instead of ending
      // the process. Default = the native behavior: the window closes, the
      // process exits, the WebView2 memory goes back to the OS.
      if let tauri::WindowEvent::CloseRequested { api, .. } = event {
        if window.label() == "main" && tray::is_enabled(window.app_handle()) {
          let _ = window.hide();
          api.prevent_close();
          return;
        }
      }
      // F5: the mini player closing by ANY path (X button, taskbar, Alt+F4)
      // still hands its position back before the webview dies.
      if let tauri::WindowEvent::CloseRequested { .. } = event {
        if window.label() != "mini" {
          return;
        }
        use tauri::Emitter;
        let app = window.app_handle();
        if let Some(state) = app.try_state::<commands::MiniPlayerState>() {
          if let Some(p) = state.0.lock().unwrap().take() {
            let _ = app.emit(
              "mini-return",
              serde_json::json!({ "mediaId": p.0, "positionMs": p.1 }),
            );
          }
        }
      }
    })
    .setup(|app| {
      // Phase 6 STEP 1: the identifier change moves app dirs — rescue the
      // existing library (db + thumbs) once, before the sql plugin opens it.
      legacy::migrate(app.handle());

      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }

      // Local CORS media server (VR dome, FIX 1): loopback only, ephemeral
      // port, independent of the DB — the allow-list is refreshed below, once
      // the pool exists. Without it VR falls back to blob URLs.
      let media = media_server::start();
      if let Some(srv) = media.clone() {
        app.manage(srv);
      }

      // Enforce + verify pragmas once the pool exists. The pool is created
      // lazily by the plugin on first frontend use (Database.load), so retry
      // briefly. Spawned: NEVER blocks or fails a command path.
      // BUGS 30.09: 30 × 500 ms (15 s) was not enough — a cold dev build or a
      // slow first paint can beat it, the writer then NEVER manages itself,
      // and every write command (`save_progress`, `db_exec`, `thumb_record`)
      // PANICS the tokio worker ("state() called before manage()") and the
      // frontend sees a dead IPC. Retry for two minutes; the writer is also
      // spawned lazily on first use as a belt-and-braces path.
      let handle = app.handle().clone();
      tauri::async_runtime::spawn(async move {
        for _ in 0..240 {
          tokio::time::sleep(std::time::Duration::from_millis(500)).await;
          if let Ok(pool) = commands::pool_for(&handle).await {
            let _ = sqlx::query("PRAGMA foreign_keys = ON").execute(&pool).await;
            let _ = sqlx::query("PRAGMA journal_mode = WAL").execute(&pool).await;
            let _ = sqlx::query("PRAGMA synchronous = NORMAL").execute(&pool).await;
            let _ = sqlx::query(format!("PRAGMA busy_timeout = {}", writer::BUSY_TIMEOUT_MS).as_str())
              .execute(&pool)
              .await;

            // single-writer: EVERY media write (thumbs batched, UI immediate)
            // goes through one task — no more write-lock contention storms.
            // The loop is non-exiting by construction (a quiet period is NOT a
            // shutdown — that was the "writer task stopped" bug); the managed
            // handle is also Clone + Send, so a broken channel surfaces as a
            // db_exec error and the frontend surfaces a toast, not a hang.
            let w = writer::spawn(handle.clone(), pool.clone());
            handle.manage(w);
            log::info!("single-writer db task started (batch 64 / 200ms)");
            let fk: i64 =
              sqlx::query_scalar("PRAGMA foreign_keys").fetch_one(&pool).await.unwrap_or(0);
            let mode: String = sqlx::query_scalar("PRAGMA journal_mode")
              .fetch_one(&pool)
              .await
              .unwrap_or_default();
            log::info!("sqlite pragmas: foreign_keys={fk} journal_mode={mode}");
            if fk != 1 {
              log::warn!("foreign_keys pragma is OFF — ON DELETE CASCADE will not fire");
            }
            // asset protocol: allow serving files from every stored root
            assets::allow_stored_roots(handle.clone()).await;

            // same roots feed the CORS media server used by the VR dome
            if let Some(srv) = media.clone() {
              srv.refresh(&handle).await;
            }

            restore_watchers(&handle, &pool).await;

            // v9: the SQL search column — once per database, before the first
            // query can arrive (a search must see pre-update rows too).
            match commands::backfill_path_lc(&pool).await {
              Ok(0) => {}
              Ok(n) => log::info!("path_lc backfilled: {n} row(s)"),
              Err(e) => log::warn!("path_lc backfill failed: {e}"),
            }

            // v11: file birth times for the "appeared on disk" sort. Stats on
            // every pre-migration row — background on purpose, so the first
            // query is not held behind a few thousand filesystem calls.
            let created_pool = pool.clone();
            tauri::async_runtime::spawn(async move {
              match commands::backfill_created(&created_pool).await {
                Ok(0) => {}
                Ok(n) => log::info!("created backfilled: {n} row(s)"),
                Err(e) => log::warn!("created backfill failed: {e}"),
              }
            });

            // The frontend gates its first library query on this (S1.10):
            // migrations, writer, asset scope and watchers are all live now.
            handle
              .state::<commands::BackendState>()
              .ready
              .store(true, std::sync::atomic::Ordering::SeqCst);
            let _ = handle.emit("backend-ready", ());
            log::info!("backend ready: writer + asset scope + watchers");
            break;
          }
        }
      });

      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}

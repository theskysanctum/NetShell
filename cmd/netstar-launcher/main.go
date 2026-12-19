// Command netstar-launcher is the Wails v3 shell for NetStar Launcher.
//
// Step 2 of the rewrite: one fullscreen window shows the existing launcher
// page, with a tray icon, a global hotkey, single-instance handling and a
// close button that puts the launcher away instead of stopping it. The
// Electron files stay in place until parity.
package main

import (
	"fmt"
	"log"
	"log/slog"
	"net/http"
	"os"
	"path/filepath"
	"sync"
	"sync/atomic"
	"time"

	"github.com/wailsapp/wails/v3/pkg/application"
	"github.com/wailsapp/wails/v3/pkg/events"

	netstar "github.com/theskysanctum/netstar-launcher"
	"github.com/theskysanctum/netstar-launcher/internal/core/deps"
	"github.com/theskysanctum/netstar-launcher/internal/core/settings"
	"github.com/theskysanctum/netstar-launcher/internal/core/shell"
	"github.com/theskysanctum/netstar-launcher/internal/platform"
)

// version is the shell version shown in About. Release builds can set it with -ldflags.
var version = "0.1.0"

const (
	appName        = "NetStar Launcher"
	appDescription = "A launcher for apps, games and the web."
	uniqueID       = "com.netstar.launcher"
	// toggleShortcut matches the Electron launcher's toggle shortcut.
	toggleShortcut = "CmdOrCtrl+Alt+Space"
)

// runner owns the window and the quit state shared by the tray, the hotkey,
// the close hook and a second instance launch.
type runner struct {
	windowed bool
	quitting atomic.Bool
	// visible mirrors the window's shown state so background workers and the
	// pad layer can read it without a main-thread round trip through Wails.
	visible atomic.Bool

	// onHide runs before the window is put away (for example, to lock the Adult shelf).
	onHide func()

	mu     sync.Mutex
	app    *application.App
	window *application.WebviewWindow
}

func (r *runner) setApp(app *application.App) {
	r.mu.Lock()
	r.app = app
	r.mu.Unlock()
}

func (r *runner) setWindow(window *application.WebviewWindow) {
	r.mu.Lock()
	r.window = window
	r.mu.Unlock()
}

func (r *runner) get() (*application.App, *application.WebviewWindow) {
	r.mu.Lock()
	defer r.mu.Unlock()
	return r.app, r.window
}

// show brings the launcher to the front in fullscreen, unless --windowed is set.
func (r *runner) show() {
	if r.quitting.Load() {
		return
	}
	_, window := r.get()
	if window == nil {
		return
	}
	if !r.visible.Load() {
		window.Show()
		r.visible.Store(true)
	}
	if !r.windowed && !window.IsFullscreen() {
		window.Fullscreen()
	}
	window.Focus()
}

// hide puts the launcher away without stopping it.
func (r *runner) hide() {
	if r.onHide != nil {
		r.onHide()
	}
	r.visible.Store(false)
	_, window := r.get()
	if window != nil {
		window.Hide()
	}
}

// toggle shows a hidden launcher and hides a visible one.
func (r *runner) toggle() {
	if r.quitting.Load() {
		return
	}
	_, window := r.get()
	if window == nil {
		return
	}
	if r.visible.Load() {
		r.hide()
		return
	}
	r.show()
}

// quit stops the launcher for real. The close hook lets the window close.
func (r *runner) quit() {
	app, _ := r.get()
	if app == nil {
		return
	}
	r.quitting.Store(true)
	app.Quit()
}

// onSecondInstance brings the running launcher forward, or quits it when the
// second launch was `--quit` (how an installer asks the launcher to stand down).
func (r *runner) onSecondInstance(data application.SecondInstanceData) {
	if hasArg(data.Args, "--quit") {
		r.quit()
		return
	}
	r.show()
}

func hasArg(args []string, want string) bool {
	for _, arg := range args {
		if arg == want {
			return true
		}
	}
	return false
}

// launcherAssets serves the existing page from the embedded copy of src/ and
// the theme files. The page opens at its directory URL, /src/desktop/, so
// every relative link (../ui-scale.js, ../../vendor/netstar-core/...,
// desktop.css, desktop.js, ../wails-bridge.js) resolves exactly as it does
// under Electron. http.FileServer answers a direct /index.html request with a
// 301 redirect, and WebKitGTK does not follow redirects on the wails://
// scheme, so those paths are served as /src/desktop/ instead.
func launcherAssets() http.Handler {
	files := http.FileServer(http.FS(netstar.WebFiles()))
	return http.HandlerFunc(func(w http.ResponseWriter, req *http.Request) {
		switch req.URL.Path {
		case "/", "/index.html", "/src/desktop/index.html":
			req = req.Clone(req.Context())
			req.URL.Path = "/src/desktop/"
		}
		files.ServeHTTP(w, req)
	})
}

func main() {
	windowed := hasArg(os.Args[1:], "--windowed")

	profileDir, err := settings.DefaultDir()
	if err != nil {
		log.Printf("netstar: cannot find the profile folder: %v", err)
		profileDir = filepath.Join(".", settings.ProfileFolder)
	}
	d := &deps.Deps{
		ProfileDir: profileDir,
		AppDataDir: filepath.Dir(profileDir),
		Assets:     netstar.WebFiles(),
		LaunchFile: platform.LaunchFile,
		LaunchURL:  platform.LaunchURL,
		OpenURL:    platform.OpenURL,
		OpenFolder: platform.OpenFolder,
	}
	service := shell.New(profileDir, version, windowed, d)

	r := &runner{windowed: windowed}
	var displayOnce sync.Once

	// Production builds drop the Wails system log. Set NETSTAR_WAILS_DEBUG=1
	// to see asset requests and webview events when the page does not load.
	var wailsLogger *slog.Logger
	if os.Getenv("NETSTAR_WAILS_DEBUG") != "" {
		wailsLogger = slog.New(slog.NewTextHandler(os.Stderr, &slog.HandlerOptions{Level: slog.LevelDebug}))
	}
	app := application.New(application.Options{
		Name:        appName,
		Description: appDescription,
		Icon:        netstar.TrayIcon(),
		Logger:      wailsLogger,
		LogLevel:    slog.LevelDebug,
		Services: []application.Service{
			application.NewService(service),
		},
		Assets: application.AssetOptions{
			Handler: launcherAssets(),
		},
		SingleInstance: &application.SingleInstanceOptions{
			UniqueID:               uniqueID,
			OnSecondInstanceLaunch: r.onSecondInstance,
		},
		// Linux: the application id matches the desktop file's StartupWMClass
		// (and the Wayland surface app id), and hiding the last window keeps the
		// launcher in the tray.
		Linux: application.LinuxOptions{
			ApplicationID:                 uniqueID,
			DisableQuitOnLastWindowClosed: true,
		},
		Mac: application.MacOptions{
			ApplicationShouldTerminateAfterLastWindowClosed: false,
		},
		ErrorHandler: func(err error) {
			log.Printf("netstar: %v", err)
		},
	})
	r.setApp(app)

	// A second launch with --quit has already asked the running launcher to
	// stop inside application.New. As the first instance, exit quietly.
	if hasArg(os.Args[1:], "--quit") {
		return
	}

	service.HideWindow = r.hide
	service.QuitApp = r.quit
	service.ToggleWindow = r.toggle
	service.LauncherOpen = func() bool {
		return r.visible.Load()
	}
	service.PrefsChanged = func(saved map[string]any) {
		app.Event.Emit("shell:prefs-changed", saved)
	}
	service.ParentalChanged = func(unlocked bool) {
		app.Event.Emit("shell:parental", unlocked)
	}
	service.EmitEvent = func(name string, data any) {
		app.Event.Emit(name, data)
	}
	service.ReadClipboard = func() string {
		text, _ := app.Clipboard.Text()
		return text
	}
	service.WriteClipboard = func(text string) {
		app.Clipboard.SetText(text)
	}
	// The screen the launcher lives on is the saved displayId, with the primary display as the default.
	// Moving is done through the Wails screen list, so it works on every platform Wails can draw on.
	service.ListDisplays = func() []map[string]any {
		screens := app.Screen.GetAll()
		if len(screens) == 0 {
			return []map[string]any{}
		}
		selected := ""
		if saved := service.Prefs(); saved != nil {
			selected, _ = saved["displayId"].(string)
		}
		hasSelected := false
		for _, screen := range screens {
			if screen.ID == selected {
				hasSelected = true
				break
			}
		}
		if !hasSelected {
			selected = ""
			for _, screen := range screens {
				if screen.IsPrimary {
					selected = screen.ID
					break
				}
			}
		}
		choices := make([]map[string]any, 0, len(screens))
		for index, screen := range screens {
			label := screen.Name
			if label == "" {
				label = fmt.Sprintf("Display %d", index+1)
			}
			choices = append(choices, map[string]any{
				"id": screen.ID, "label": label,
				"primary": screen.IsPrimary, "current": screen.ID == selected,
				"width": screen.Bounds.Width, "height": screen.Bounds.Height,
				"scale": float64(screen.ScaleFactor),
			})
		}
		return choices
	}
	service.ApplyDisplay = func(id string) {
		if r.quitting.Load() {
			return
		}
		_, window := r.get()
		if window == nil {
			return
		}
		screen := app.Screen.GetByID(id)
		if screen == nil {
			return
		}
		if current, err := window.GetScreen(); err == nil && current != nil && current.ID == id {
			return
		}
		// Changing screens while fullscreen needs the window to leave fullscreen first, then fill
		// the chosen screen again; in windowed mode SetScreen centers it on the new work area.
		if window.IsFullscreen() {
			window.UnFullscreen()
		}
		window.SetScreen(screen)
		if !r.windowed && !window.IsFullscreen() {
			window.Fullscreen()
		}
	}
	r.onHide = func() { service.LockParental() }

	window := app.Window.NewWithOptions(application.WebviewWindowOptions{
		Title:            appName,
		Width:            1280,
		Height:           800,
		MinWidth:         640,
		MinHeight:        480,
		BackgroundColour: application.NewRGB(6, 7, 15),
		URL:              "/src/desktop/",
	})
	r.setWindow(window)
	r.visible.Store(true)

	service.ChooseFolder = func(title, button, start string) (string, bool) {
		folder, ok := chooseFolder(app, title, button, start)
		return folder, !ok
	}
	d.PickFolder = func(title, button, start string) (string, bool) {
		return chooseFolder(app, title, button, start)
	}
	d.PickFile = func(title, button, start string) (string, bool) {
		return chooseFile(app, title, button, start)
	}

	// The pad layer runs beside the page: controller bridge, loopback feed,
	// owner watch, pointer mapping and Start-button toggle.
	service.StartPad()

	// The phone server runs beside the page. A port that is already taken is
	// logged once and stays visible in LinkState; the launcher keeps working.
	if err := service.StartPhone(); err != nil {
		log.Printf("netstar: NetStar Remote did not start: %v", err)
	}

	// Closing the window puts the launcher away; only Quit (tray or --quit) stops it.
	window.RegisterHook(events.Common.WindowClosing, func(e *application.WindowEvent) {
		if r.quitting.Load() {
			return
		}
		r.hide()
		e.Cancel()
	})

	// The page re-reads its lists each time it comes back into view.
	window.RegisterHook(events.Common.WindowShow, func(*application.WindowEvent) {
		r.visible.Store(true)
		app.Event.Emit("shell:shown")
		// Put the launcher on its saved display once the window and screen list exist.
		displayOnce.Do(func() {
			saved := service.Prefs()
			id, _ := saved["displayId"].(string)
			if id == "" {
				return
			}
			go func() {
				time.Sleep(300 * time.Millisecond)
				service.ApplyDisplay(id)
			}()
		})
	})
	window.RegisterHook(events.Common.WindowHide, func(*application.WindowEvent) {
		r.visible.Store(false)
	})

	// Tray icon: click toggles the launcher, menu shows it or quits.
	tray := app.SystemTray.New()
	tray.SetIcon(netstar.TrayIcon())
	tray.SetTooltip(fmt.Sprintf("%s — launcher (Ctrl+Alt+Space)", appName))
	menu := app.NewMenu()
	menu.Add("Show NetStar Launcher").OnClick(func(*application.Context) {
		r.show()
	})
	menu.AddSeparator()
	menu.Add("Quit NetStar Launcher").OnClick(func(*application.Context) {
		r.quit()
	})
	tray.SetMenu(menu)
	tray.OnClick(r.toggle)

	// Global hotkey: show or hide the launcher from anywhere.
	if err := app.GlobalShortcut.Register(toggleShortcut, r.toggle); err != nil {
		log.Printf("netstar: could not register %s; use the tray icon instead: %v", toggleShortcut, err)
	}

	if !windowed {
		window.Fullscreen()
	}

	runErr := app.Run()
	service.StopPad()
	service.StopPhone()
	if runErr != nil {
		log.Fatalf("netstar: %v", runErr)
	}
}

// selectionResult turns a dialog answer into the picker contract: ok is true
// only when the user chose a path and the dialog did not fail.
func selectionResult(path string, err error) (string, bool) {
	if err != nil || path == "" {
		return "", false
	}
	return path, true
}

func chooseFolder(app *application.App, title, button, start string) (string, bool) {
	dialog := app.Dialog.OpenFile().
		SetTitle(title).
		SetButtonText(button).
		CanChooseDirectories(true).
		CanChooseFiles(false).
		CanCreateDirectories(true)
	if start != "" {
		dialog = dialog.SetDirectory(start)
	}
	folder, err := dialog.PromptForSingleSelection()
	return selectionResult(folder, err)
}

func chooseFile(app *application.App, title, button, start string) (string, bool) {
	dialog := app.Dialog.OpenFile().
		SetTitle(title).
		SetButtonText(button).
		CanChooseDirectories(false).
		CanChooseFiles(true).
		// On macOS a .app bundle is a folder. Selecting it as a file lets the
		// programs and games pickers return the bundle path itself.
		TreatsFilePackagesAsDirectories(false)
	if start != "" {
		dialog = dialog.SetDirectory(start)
	}
	file, err := dialog.PromptForSingleSelection()
	return selectionResult(file, err)
}

// Package platform reports what this computer and this build can do.
//
// The UI must ask before it shows a system control. A capability that the
// platform adapter cannot provide is false, and the UI hides the control or
// explains that it is not available.
package platform

import (
	"runtime"

	"github.com/theskysanctum/netstar-launcher/internal/platform/darwin"
	"github.com/theskysanctum/netstar-launcher/internal/platform/linux"
	"github.com/theskysanctum/netstar-launcher/internal/platform/windows"
)

// Capability names one platform feature the shell can use.
type Capability string

const (
	Tray             Capability = "tray"
	GlobalHotkey     Capability = "global-hotkey"
	SingleInstance   Capability = "single-instance"
	Fullscreen       Capability = "fullscreen"
	Clipboard        Capability = "clipboard"
	FileDialog       Capability = "file-dialog"
	ForegroundWindow Capability = "foreground-window"
	InputInjection   Capability = "input-injection"
	VirtualPad       Capability = "virtual-pad"
	SystemControls   Capability = "system-controls"
)

// Report tells the UI what the current platform can do. Reasons explains
// each false capability in plain words so a panel can say why.
type Report struct {
	OS           string            `json:"os"`
	Arch         string            `json:"arch"`
	Capabilities map[string]bool   `json:"capabilities"`
	Reasons      map[string]string `json:"reasons,omitempty"`
}

// Current returns the report for the OS this binary was built for.
func Current() Report {
	report := Report{
		OS:           runtime.GOOS,
		Arch:         runtime.GOARCH,
		Capabilities: map[string]bool{},
		Reasons:      map[string]string{},
	}
	switch runtime.GOOS {
	case "windows":
		for name, ok := range windows.Capabilities() {
			report.Capabilities[name] = ok
		}
		for name, reason := range windows.Reasons() {
			report.Reasons[name] = reason
		}
	case "linux":
		for name, ok := range linux.Capabilities() {
			report.Capabilities[name] = ok
		}
		for name, reason := range linux.Reasons() {
			report.Reasons[name] = reason
		}
	case "darwin":
		for name, ok := range darwin.Capabilities() {
			report.Capabilities[name] = ok
		}
		for name, reason := range darwin.Reasons() {
			report.Reasons[name] = reason
		}
	}
	if len(report.Reasons) == 0 {
		report.Reasons = nil
	}
	return report
}

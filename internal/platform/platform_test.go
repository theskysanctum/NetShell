package platform

import (
	"testing"

	"github.com/theskysanctum/netstar-launcher/internal/system"
)

func TestCurrentIncludesSystemCapabilitiesAndReasons(t *testing.T) {
	report := Current()
	for _, name := range system.CapabilityList {
		supported, ok := report.Capabilities[name]
		if !ok {
			t.Fatalf("capability %q missing from the report", name)
		}
		if !supported && report.Reasons[name] == "" {
			t.Fatalf("false capability %q has no reason", name)
		}
	}
	any := false
	for _, name := range system.CapabilityList {
		if report.Capabilities[name] {
			any = true
			break
		}
	}
	if report.Capabilities[string(SystemControls)] != any {
		t.Fatalf("system-controls = %v, want %v", report.Capabilities[string(SystemControls)], any)
	}
	if !any && report.Reasons[string(SystemControls)] == "" {
		t.Fatalf("system-controls is false with no reason")
	}
}

func TestCurrentHidesUnportedFilesAndShowsMedia(t *testing.T) {
	report := Current()
	if supported, ok := report.Capabilities[string(Files)]; !ok || supported {
		t.Fatalf("capability files = %v (present %v), want false", supported, ok)
	}
	if report.Reasons[string(Files)] == "" {
		t.Fatal("false capability files has no reason")
	}
	if supported, ok := report.Capabilities[string(Media)]; !ok || !supported {
		t.Fatalf("capability media = %v (present %v), want true", supported, ok)
	}
	if report.Reasons[string(Media)] != "" {
		t.Fatalf("media has a reason while enabled: %q", report.Reasons[string(Media)])
	}
}

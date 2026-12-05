package main

import (
	"os"
	"testing"
)

// docs/ belongs to the flightdeck platform: `make upgrade` deletes it and
// copies the release's docs/ in its place, so any app file there is lost
// (docs/course-design.md was, on the v0.5.1 upgrade).
var platformDocs = map[string]bool{
	"contract.md":   true,
	"dockerfile.md": true,
	"example.md":    true,
	"pipeline.md":   true,
}

func TestDocsHoldsOnlyPlatformFiles(t *testing.T) {
	entries, err := os.ReadDir("docs")
	if err != nil {
		t.Fatal(err)
	}
	for _, e := range entries {
		if !platformDocs[e.Name()] {
			t.Errorf("docs/%s: docs/ is platform-owned and `make upgrade` deletes it wholesale. "+
				"Move app docs to design/ (agent notes go in APP.md). "+
				"If `make upgrade` itself just added this file, add it to platformDocs in repo_test.go.", e.Name())
		}
	}
}

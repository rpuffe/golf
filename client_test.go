package main

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"testing/fstest"
)

// A returning player must not download the whole game again.
func TestClientFilesRevalidate(t *testing.T) {
	web := fstest.MapFS{
		"index.html":     {Data: []byte("<p>golf</p>")},
		"models/pro.bin": {Data: []byte("sculpted")},
		"lib/three.js":   {Data: []byte("lib")},
	}
	h := serveClient(web, fileTags(web))
	get := func(path, tag string) *httptest.ResponseRecorder {
		r := httptest.NewRequest(http.MethodGet, path, nil)
		if tag != "" {
			r.Header.Set("If-None-Match", tag)
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w
	}
	for _, path := range []string{"/", "/models/pro.bin"} {
		first := get(path, "")
		tag := first.Header().Get("ETag")
		if first.Code != http.StatusOK || tag == "" || first.Header().Get("Cache-Control") != "no-cache" {
			t.Fatalf("%s: code %d, headers %v", path, first.Code, first.Header())
		}
		if again := get(path, tag); again.Code != http.StatusNotModified || again.Body.Len() != 0 {
			t.Errorf("%s again: code %d with %d bytes, want 304 and none", path, again.Code, again.Body.Len())
		}
		if stale := get(path, `"old"`); stale.Code != http.StatusOK {
			t.Errorf("%s after a change: code %d, want 200", path, stale.Code)
		}
	}
	if cc := get("/lib/three.js", "").Header().Get("Cache-Control"); cc != "public, max-age=86400" {
		t.Errorf("lib cache-control %q", cc)
	}
	if code := get("/models/", "").Code; code != http.StatusNotFound {
		t.Errorf("directory listing: code %d, want 404", code)
	}
}

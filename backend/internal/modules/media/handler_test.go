package media

import (
	"bytes"
	"context"
	"encoding/json"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"plantlog/backend/internal/modules/auth"
	"plantlog/backend/internal/platform/httpx"
)

type fakeStorage struct {
	lastBucket      string
	lastPath        string
	lastContentType string
	signedCalled    bool
}

func (f *fakeStorage) UploadObject(_ context.Context, bucket, objectPath, contentType string, _ []byte) (string, error) {
	f.lastBucket = bucket
	f.lastPath = objectPath
	f.lastContentType = contentType
	return "https://example.supabase.co/storage/v1/object/public/" + bucket + "/" + objectPath, nil
}

func (f *fakeStorage) CreateSignedURL(_ context.Context, bucket, objectPath string, _ int) (string, error) {
	f.signedCalled = true
	return "https://example.supabase.co/storage/v1/object/sign/" + bucket + "/" + objectPath + "?token=signed123", nil
}

func (f *fakeStorage) DeleteObject(_ context.Context, _, _ string) error {
	return nil
}

type stubAuth struct {
	identity auth.Identity
}

func (s stubAuth) Authenticate(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		next.ServeHTTP(w, r.WithContext(auth.WithIdentity(r.Context(), s.identity)))
	})
}

func (s stubAuth) RequireRole(_ ...string) httpx.Middleware {
	return func(next http.Handler) http.Handler { return next }
}

func makeMultipartRequest(t *testing.T, fieldName, filename string, payload []byte, bucket string) *http.Request {
	t.Helper()
	var buf bytes.Buffer
	writer := multipart.NewWriter(&buf)
	part, err := writer.CreateFormFile(fieldName, filename)
	if err != nil {
		t.Fatalf("create form file: %v", err)
	}
	if _, err := part.Write(payload); err != nil {
		t.Fatalf("write payload: %v", err)
	}
	if bucket != "" {
		_ = writer.WriteField("bucket", bucket)
	}
	if err := writer.Close(); err != nil {
		t.Fatalf("close multipart writer: %v", err)
	}

	req := httptest.NewRequest(http.MethodPost, "/api/v1/media/upload", &buf)
	req.Header.Set("Content-Type", writer.FormDataContentType())
	return req
}

func TestMediaUploadValidatesFormatSizeUUIDAndSignedPrivateBucket(t *testing.T) {
	storage := &fakeStorage{}
	mod := NewModule(storage, BucketTanaman, BucketTanaman, BucketJurnal)

	mux := http.NewServeMux()
	mod.RegisterRoutes(mux, stubAuth{identity: auth.Identity{UserID: "user-42", Role: auth.RolePembeli}})

	// 1. Valid PNG uploaded to private bucket foto-jurnal -> returns signed URL
	pngBytes := []byte{0x89, 'P', 'N', 'G', '\r', '\n', 0x1a, '\n', 0, 0, 0, 13, 'I', 'H', 'D', 'R'}
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, makeMultipartRequest(t, "file", "daun.png", pngBytes, BucketJurnal))
	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201 for PNG upload, got %d: %s", rec.Code, rec.Body.String())
	}

	var resp struct {
		Data UploadResult `json:"data"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &resp); err != nil {
		t.Fatalf("decode upload response: %v", err)
	}
	if resp.Data.Bucket != BucketJurnal || resp.Data.ContentType != "image/png" {
		t.Fatalf("unexpected upload result: %+v", resp.Data)
	}
	if !storage.signedCalled || !strings.Contains(resp.Data.URL, "/object/sign/") {
		t.Fatalf("expected signed URL for private bucket foto-jurnal, got %q", resp.Data.URL)
	}
	if !strings.HasPrefix(resp.Data.Path, "user-42/") || !strings.HasSuffix(resp.Data.Path, ".png") {
		t.Fatalf("expected user-prefixed UUID .png path, got %q", resp.Data.Path)
	}

	// 2. Valid WebP uploaded to public bucket foto-tanaman -> returns public URL
	storage.signedCalled = false
	webpBytes := []byte{'R', 'I', 'F', 'F', 0x10, 0, 0, 0, 'W', 'E', 'B', 'P', 'V', 'P', '8', ' '}
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, makeMultipartRequest(t, "file", "plant.webp", webpBytes, ""))
	if rec.Code != http.StatusCreated {
		t.Fatalf("expected 201 for WebP upload, got %d: %s", rec.Code, rec.Body.String())
	}
	if storage.signedCalled || storage.lastContentType != "image/webp" || storage.lastBucket != BucketTanaman {
		t.Fatalf("expected public image/webp in foto-tanaman, got signed=%v ct=%s bucket=%s", storage.signedCalled, storage.lastContentType, storage.lastBucket)
	}

	// 3. Invalid plain text disguised as .jpg -> 400
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, makeMultipartRequest(t, "file", "fake.jpg", []byte("not an image at all"), ""))
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for non-image content, got %d", rec.Code)
	}

	// 4. Invalid bucket -> 400
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, makeMultipartRequest(t, "file", "daun.png", pngBytes, "evil-bucket"))
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for invalid bucket, got %d", rec.Code)
	}

	// 5. Oversize (> 5 MB) -> 413
	huge := make([]byte, MaxUploadSizeBytes+10)
	copy(huge, pngBytes)
	rec = httptest.NewRecorder()
	mux.ServeHTTP(rec, makeMultipartRequest(t, "file", "huge.png", huge, ""))
	if rec.Code != http.StatusRequestEntityTooLarge {
		t.Fatalf("expected 413 for oversize upload, got %d", rec.Code)
	}
}

package media

import (
	"context"
	"net/http"

	"plantlog/backend/internal/modules/auth"
)

// Uploader is the module interface other modules can depend on.
type Uploader interface {
	Upload(ctx context.Context, userID, bucket string, data []byte) (UploadResult, error)
	Delete(ctx context.Context, bucket, objectPath string) error
}

// Module wires the media upload feature.
type Module struct {
	Service *Service
	Handler *Handler
}

func NewModule(storage StorageClient, defaultBucket string, allowedBuckets ...string) *Module {
	service := NewService(storage, defaultBucket, allowedBuckets...)
	return &Module{
		Service: service,
		Handler: NewHandler(service),
	}
}

func (m *Module) RegisterRoutes(mux *http.ServeMux, authMW auth.AuthMiddleware) {
	mux.Handle("POST /api/v1/media/upload", authMW.Authenticate(http.HandlerFunc(m.Handler.Upload)))
}

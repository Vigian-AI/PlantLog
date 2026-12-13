package media

import "errors"

const (
	MaxUploadSizeBytes = 5 << 20 // 5 MB
	BucketTanaman      = "foto-tanaman"
	BucketJurnal       = "foto-jurnal"
)

var (
	ErrFileTooLarge       = errors.New("ukuran foto maksimal 5 MB")
	ErrUnsupportedType    = errors.New("format foto harus JPEG, PNG, atau WebP")
	ErrInvalidBucket      = errors.New("bucket tujuan tidak valid")
	ErrEmptyFile          = errors.New("file foto wajib diunggah")
)

// UploadResult is returned by POST /api/v1/media/upload.
type UploadResult struct {
	URL         string `json:"url"`
	Path        string `json:"path"`
	Bucket      string `json:"bucket"`
	ContentType string `json:"content_type"`
	Size        int64  `json:"size"`
}

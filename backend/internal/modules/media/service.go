package media

import (
	"context"
	"fmt"
	"net/http"
	"strings"

	"github.com/google/uuid"
)

const defaultSignedURLTTLSeconds = 3600 // 1 hour for private bucket (foto-jurnal)

// StorageClient abstracts object uploads and signed URL generation for Supabase Storage.
type StorageClient interface {
	UploadObject(ctx context.Context, bucket, objectPath, contentType string, data []byte) (string, error)
	CreateSignedURL(ctx context.Context, bucket, objectPath string, expiresInSeconds int) (string, error)
	DeleteObject(ctx context.Context, bucket, objectPath string) error
}

type Service struct {
	storage        StorageClient
	defaultBucket  string
	allowedBuckets map[string]struct{}
	privateBuckets map[string]struct{}
}

func NewService(storage StorageClient, defaultBucket string, allowedBuckets ...string) *Service {
	if defaultBucket == "" {
		defaultBucket = BucketTanaman
	}
	allowed := map[string]struct{}{
		defaultBucket: {},
		BucketTanaman: {},
		BucketJurnal:  {},
	}
	for _, b := range allowedBuckets {
		if trimmed := strings.TrimSpace(b); trimmed != "" {
			allowed[trimmed] = struct{}{}
		}
	}
	return &Service{
		storage:        storage,
		defaultBucket:  defaultBucket,
		allowedBuckets: allowed,
		privateBuckets: map[string]struct{}{
			BucketJurnal: {},
		},
	}
}

// Upload validates image size & magic bytes, generates a UUID path in the user's folder,
// uploads to Supabase Storage, and returns a public URL (foto-tanaman) or signed URL (foto-jurnal).
func (s *Service) Upload(ctx context.Context, userID, bucket string, data []byte) (UploadResult, error) {
	if len(data) == 0 {
		return UploadResult{}, ErrEmptyFile
	}
	if int64(len(data)) > MaxUploadSizeBytes {
		return UploadResult{}, ErrFileTooLarge
	}

	targetBucket := strings.TrimSpace(bucket)
	if targetBucket == "" {
		targetBucket = s.defaultBucket
	}
	if _, ok := s.allowedBuckets[targetBucket]; !ok {
		return UploadResult{}, ErrInvalidBucket
	}

	contentType, ext, ok := detectAllowedImageType(data)
	if !ok {
		return UploadResult{}, ErrUnsupportedType
	}

	folder := strings.TrimSpace(userID)
	if folder == "" {
		folder = "anonymous"
	}
	objectPath := fmt.Sprintf("%s/%s%s", folder, uuid.NewString(), ext)

	resultURL, err := s.storage.UploadObject(ctx, targetBucket, objectPath, contentType, data)
	if err != nil {
		return UploadResult{}, fmt.Errorf("upload media object: %w", err)
	}

	if _, isPrivate := s.privateBuckets[targetBucket]; isPrivate {
		signedURL, err := s.storage.CreateSignedURL(ctx, targetBucket, objectPath, defaultSignedURLTTLSeconds)
		if err != nil {
			return UploadResult{}, fmt.Errorf("sign private media object: %w", err)
		}
		resultURL = signedURL
	}

	return UploadResult{
		URL:         resultURL,
		Path:        objectPath,
		Bucket:      targetBucket,
		ContentType: contentType,
		Size:        int64(len(data)),
	}, nil
}

// Delete removes an object from Supabase Storage.
func (s *Service) Delete(ctx context.Context, bucket, objectPath string) error {
	targetBucket := strings.TrimSpace(bucket)
	if targetBucket == "" {
		targetBucket = s.defaultBucket
	}
	if _, ok := s.allowedBuckets[targetBucket]; !ok {
		return ErrInvalidBucket
	}
	return s.storage.DeleteObject(ctx, targetBucket, objectPath)
}

func detectAllowedImageType(data []byte) (contentType, ext string, ok bool) {
	// Check WebP RIFF....WEBP header explicitly as well as http.DetectContentType.
	if len(data) >= 12 &&
		string(data[0:4]) == "RIFF" &&
		string(data[8:12]) == "WEBP" {
		return "image/webp", ".webp", true
	}

	detected := http.DetectContentType(data)
	switch detected {
	case "image/jpeg":
		return "image/jpeg", ".jpg", true
	case "image/png":
		return "image/png", ".png", true
	case "image/webp":
		return "image/webp", ".webp", true
	default:
		return "", "", false
	}
}

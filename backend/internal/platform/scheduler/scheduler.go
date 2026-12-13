package scheduler

import (
	"context"
	"log"
	"time"
)

// Start runs job periodically in a background goroutine until ctx is cancelled.
func Start(ctx context.Context, name string, interval time.Duration, job func(context.Context) error) {
	if interval <= 0 {
		return
	}
	go func() {
		ticker := time.NewTicker(interval)
		defer ticker.Stop()

		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				if err := job(ctx); err != nil {
					log.Printf("scheduler %s error: %v", name, err)
				}
			}
		}
	}()
}

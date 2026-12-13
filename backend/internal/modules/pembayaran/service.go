package pembayaran

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"strconv"
	"time"
)

var (
	ErrInvalidSignature = errors.New("signature webhook tidak valid")
	ErrAmountMismatch   = errors.New("jumlah pembayaran tidak sesuai")
)

type Service struct {
	repo         Repository
	provider     PaymentProvider
	orderUpdater OrderStatusUpdater
}

func NewService(repo Repository, provider PaymentProvider, orderUpdater OrderStatusUpdater) *Service {
	return &Service{
		repo:         repo,
		provider:     provider,
		orderUpdater: orderUpdater,
	}
}

func (s *Service) SetOrderUpdater(updater OrderStatusUpdater) {
	s.orderUpdater = updater
}

func (s *Service) CreatePayment(ctx context.Context, input CreateTransactionInput) (Payment, error) {
	tx, err := s.provider.CreateTransaction(ctx, input)
	if err != nil {
		return Payment{}, fmt.Errorf("buat transaksi gateway: %w", err)
	}

	payment := Payment{
		PesananID:  input.PesananID,
		Gateway:    tx.Gateway,
		Referensi:  tx.Referensi,
		Status:     StatusPending,
		Jumlah:     input.Amount,
		PaymentURL: tx.PaymentURL,
	}
	return s.repo.Create(ctx, payment)
}

func (s *Service) GetByOrderID(ctx context.Context, orderID string) (Payment, error) {
	return s.repo.FindByOrderID(ctx, orderID)
}

func (s *Service) HandleWebhook(ctx context.Context, rawBody []byte) (Payment, error) {
	var notif WebhookNotification
	if err := json.Unmarshal(rawBody, &notif); err != nil {
		return Payment{}, fmt.Errorf("format webhook tidak valid: %w", err)
	}
	if !s.provider.VerifyWebhookSignature(notif) {
		return Payment{}, ErrInvalidSignature
	}

	existing, err := s.repo.FindByReferensi(ctx, notif.OrderID)
	if err != nil {
		return Payment{}, err
	}

	grossAmount, err := strconv.ParseFloat(notif.GrossAmount, 64)
	if err != nil || math.Abs(grossAmount-existing.Jumlah) > 0.01 {
		return Payment{}, ErrAmountMismatch
	}

	// Idempoten: webhook ganda untuk transaksi yang sudah lunas tidak diproses ulang.
	if existing.Status == StatusPaid {
		return existing, nil
	}

	nextStatus := s.provider.MapStatus(notif)
	var paidAt *time.Time
	if nextStatus == StatusPaid {
		now := time.Now().UTC()
		paidAt = &now
	}

	updated, err := s.repo.UpdateWebhookResult(ctx, existing.ID, nextStatus, notif.PaymentType, rawBody, paidAt)
	if err != nil {
		return Payment{}, err
	}

	if nextStatus == StatusPaid && s.orderUpdater != nil {
		if err := s.orderUpdater.MarkOrderPaid(ctx, existing.PesananID); err != nil {
			return Payment{}, fmt.Errorf("perbarui status pesanan: %w", err)
		}
	}

	return updated, nil
}

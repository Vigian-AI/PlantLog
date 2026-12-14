package pembayaran

import (
	"encoding/json"
	"time"
)

const (
	StatusPending = "pending"
	StatusPaid    = "paid"
	StatusFailed  = "failed"
	StatusExpired = "expired"

	MethodTunai = "tunai"
	MethodTF    = "tf"
	MethodQRIS  = "qris"
)

type Payment struct {
	ID          string          `json:"id,omitempty"`
	PesananID   string          `json:"pesanan_id"`
	Gateway     string          `json:"gateway"`
	Referensi   string          `json:"referensi"`
	Metode      string          `json:"metode,omitempty"`
	Status      string          `json:"status"`
	Jumlah      float64         `json:"jumlah"`
	PaymentURL  string          `json:"payment_url,omitempty"`
	Payload     json.RawMessage `json:"payload,omitempty"`
	DibayarPada *time.Time      `json:"dibayar_pada,omitempty"`
	CreatedAt   *time.Time      `json:"created_at,omitempty"`
}

type CreateTransactionInput struct {
	PesananID string
	OrderCode string
	Amount    float64
	Metode    string
	Customer  CustomerInfo
}

type CustomerInfo struct {
	Name  string
	Email string
	Phone string
}

type GatewayTransaction struct {
	Gateway    string
	Referensi  string
	PaymentURL string
	Token      string
}

type WebhookNotification struct {
	OrderID           string `json:"order_id"`
	StatusCode        string `json:"status_code"`
	GrossAmount       string `json:"gross_amount"`
	SignatureKey      string `json:"signature_key"`
	TransactionStatus string `json:"transaction_status"`
	PaymentType       string `json:"payment_type"`
	FraudStatus       string `json:"fraud_status"`
}

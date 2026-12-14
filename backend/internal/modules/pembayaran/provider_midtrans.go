package pembayaran

import (
	"bytes"
	"context"
	"crypto/sha512"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"time"
)

type MidtransProvider struct {
	serverKey    string
	isProduction bool
	httpClient   *http.Client
}

func NewMidtransProvider(serverKey string, isProduction bool) *MidtransProvider {
	return &MidtransProvider{
		serverKey:    serverKey,
		isProduction: isProduction,
		httpClient:   &http.Client{Timeout: 15 * time.Second},
	}
}

func (m *MidtransProvider) Name() string {
	return "midtrans"
}

func (m *MidtransProvider) CreateTransaction(ctx context.Context, input CreateTransactionInput) (GatewayTransaction, error) {
	// Sandbox local fallback when MIDTRANS_SERVER_KEY is not configured yet.
	if m.serverKey == "" {
		return GatewayTransaction{
			Gateway:    m.Name(),
			Referensi:  input.OrderCode,
			Token:      "sandbox-token-" + input.OrderCode,
			PaymentURL: "https://app.sandbox.midtrans.com/snap/v2/vtweb/sandbox-" + input.OrderCode,
		}, nil
	}

	endpoint := "https://app.sandbox.midtrans.com/snap/v1/transactions"
	if m.isProduction {
		endpoint = "https://app.midtrans.com/snap/v1/transactions"
	}

	reqBody := map[string]any{
		"transaction_details": map[string]any{
			"order_id":     input.OrderCode,
			"gross_amount": int64(input.Amount),
		},
		"customer_details": map[string]any{
			"first_name": input.Customer.Name,
			"email":      input.Customer.Email,
			"phone":      input.Customer.Phone,
		},
	}
	switch input.Metode {
	case MethodQRIS:
		reqBody["enabled_payments"] = []string{"other_qris", "qris", "gopay", "shopeepay"}
	case MethodTF:
		reqBody["enabled_payments"] = []string{"bank_transfer", "bca_va", "bni_va", "bri_va", "permata_va", "echannel"}
	}
	encoded, err := json.Marshal(reqBody)
	if err != nil {
		return GatewayTransaction{}, fmt.Errorf("encode midtrans payload: %w", err)
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(encoded))
	if err != nil {
		return GatewayTransaction{}, fmt.Errorf("create midtrans request: %w", err)
	}
	req.SetBasicAuth(m.serverKey, "")
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Accept", "application/json")

	resp, err := m.httpClient.Do(req)
	if err != nil {
		return GatewayTransaction{}, fmt.Errorf("midtrans request failed: %w", err)
	}
	defer resp.Body.Close()

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return GatewayTransaction{}, fmt.Errorf("read midtrans response: %w", err)
	}
	if resp.StatusCode < http.StatusOK || resp.StatusCode >= http.StatusMultipleChoices {
		return GatewayTransaction{}, fmt.Errorf("midtrans returned HTTP %d", resp.StatusCode)
	}

	var result struct {
		Token       string `json:"token"`
		RedirectURL string `json:"redirect_url"`
	}
	if err := json.Unmarshal(body, &result); err != nil {
		return GatewayTransaction{}, fmt.Errorf("decode midtrans response: %w", err)
	}

	return GatewayTransaction{
		Gateway:    m.Name(),
		Referensi:  input.OrderCode,
		Token:      result.Token,
		PaymentURL: result.RedirectURL,
	}, nil
}

// VerifyWebhookSignature validates Midtrans SHA512(order_id + status_code + gross_amount + server_key).
func (m *MidtransProvider) VerifyWebhookSignature(notif WebhookNotification) bool {
	if m.serverKey == "" {
		return false
	}
	raw := notif.OrderID + notif.StatusCode + notif.GrossAmount + m.serverKey
	sum := sha512.Sum512([]byte(raw))
	expected := hex.EncodeToString(sum[:])
	return subtle.ConstantTimeCompare([]byte(expected), []byte(notif.SignatureKey)) == 1
}

func (m *MidtransProvider) MapStatus(notif WebhookNotification) string {
	switch notif.TransactionStatus {
	case "capture":
		if notif.FraudStatus == "challenge" {
			return StatusPending
		}
		return StatusPaid
	case "settlement":
		return StatusPaid
	case "expire":
		return StatusExpired
	case "cancel", "deny", "failure":
		return StatusFailed
	default:
		return StatusPending
	}
}

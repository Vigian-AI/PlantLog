package supabase

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

type Client struct {
	baseURL    string
	apiKey     string
	serviceKey string
	httpClient *http.Client
}

func New(baseURL, apiKey, serviceKey string) *Client {
	return &Client{
		baseURL:    strings.TrimRight(baseURL, "/"),
		apiKey:     apiKey,
		serviceKey: serviceKey,
		httpClient: &http.Client{Timeout: 15 * time.Second},
	}
}

func (c *Client) Get(ctx context.Context, resource string, query url.Values, userToken string) ([]byte, http.Header, error) {
	path := c.baseURL + "/rest/v1/" + resource
	if encoded := query.Encode(); encoded != "" {
		path += "?" + encoded
	}
	return c.request(ctx, http.MethodGet, path, nil, "count=exact", userToken)
}

func (c *Client) Write(ctx context.Context, method, resource string, query url.Values, body []byte, prefer string) ([]byte, error) {
	path := c.baseURL + "/rest/v1/" + resource
	if encoded := query.Encode(); encoded != "" {
		path += "?" + encoded
	}
	response, _, err := c.request(ctx, method, path, body, prefer, "")
	return response, err
}

func (c *Client) RPC(ctx context.Context, fn string, payload any) ([]byte, error) {
	body, err := json.Marshal(payload)
	if err != nil {
		return nil, fmt.Errorf("encode RPC payload: %w", err)
	}
	path := c.baseURL + "/rest/v1/rpc/" + fn
	response, _, err := c.request(ctx, http.MethodPost, path, body, "", "")
	return response, err
}

func (c *Client) UserID(ctx context.Context, token string) (string, error) {
	body, _, err := c.request(ctx, http.MethodGet, c.baseURL+"/auth/v1/user", nil, "", token)
	if err != nil {
		return "", err
	}
	return jsonStringField(body, "id")
}

func (c *Client) request(ctx context.Context, method, target string, body []byte, prefer, userToken string) ([]byte, http.Header, error) {
	var requestBody io.Reader
	if body != nil {
		requestBody = bytes.NewReader(body)
	}
	req, err := http.NewRequestWithContext(ctx, method, target, requestBody)
	if err != nil {
		return nil, nil, fmt.Errorf("create Supabase request: %w", err)
	}
	req.Header.Set("apikey", c.apiKey)
	if userToken != "" {
		req.Header.Set("Authorization", "Bearer "+userToken)
	} else {
		req.Header.Set("Authorization", "Bearer "+c.serviceKey)
	}
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	if prefer != "" {
		req.Header.Set("Prefer", prefer)
	}

	response, err := c.httpClient.Do(req)
	if err != nil {
		return nil, nil, fmt.Errorf("Supabase request failed: %w", err)
	}
	defer response.Body.Close()

	responseBody, err := io.ReadAll(response.Body)
	if err != nil {
		return nil, nil, fmt.Errorf("read Supabase response: %w", err)
	}
	if response.StatusCode < http.StatusOK || response.StatusCode >= http.StatusMultipleChoices {
		return nil, response.Header, fmt.Errorf("Supabase returned HTTP %d", response.StatusCode)
	}
	return responseBody, response.Header, nil
}

func jsonStringField(body []byte, field string) (string, error) {
	var value map[string]any
	if err := json.Unmarshal(body, &value); err != nil {
		return "", fmt.Errorf("decode Supabase response: %w", err)
	}
	result, ok := value[field].(string)
	if !ok || result == "" {
		return "", fmt.Errorf("Supabase response did not contain %s", field)
	}
	return result, nil
}

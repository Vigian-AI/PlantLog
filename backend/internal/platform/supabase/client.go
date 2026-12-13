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

type AuthUser struct {
	ID    string `json:"id"`
	Email string `json:"email"`
}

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
		httpClient: &http.Client{Timeout: 20 * time.Second},
	}
}

func (c *Client) Get(ctx context.Context, resource string, query url.Values, userToken string) ([]byte, http.Header, error) {
	path := c.baseURL + "/rest/v1/" + resource
	if encoded := query.Encode(); encoded != "" {
		path += "?" + encoded
	}
	return c.request(ctx, http.MethodGet, path, nil, "application/json", "count=exact", userToken)
}

func (c *Client) Write(ctx context.Context, method, resource string, query url.Values, body []byte, prefer string) ([]byte, error) {
	path := c.baseURL + "/rest/v1/" + resource
	if encoded := query.Encode(); encoded != "" {
		path += "?" + encoded
	}
	response, _, err := c.request(ctx, method, path, body, "application/json", prefer, "")
	return response, err
}

func (c *Client) RPC(ctx context.Context, fn string, payload any) ([]byte, error) {
	body, err := json.Marshal(payload)
	if err != nil {
		return nil, fmt.Errorf("encode RPC payload: %w", err)
	}
	path := c.baseURL + "/rest/v1/rpc/" + fn
	response, _, err := c.request(ctx, http.MethodPost, path, body, "application/json", "", "")
	return response, err
}

func (c *Client) UserID(ctx context.Context, token string) (string, error) {
	user, err := c.UserInfo(ctx, token)
	if err != nil {
		return "", err
	}
	return user.ID, nil
}

func (c *Client) UserInfo(ctx context.Context, token string) (AuthUser, error) {
	body, _, err := c.request(ctx, http.MethodGet, c.baseURL+"/auth/v1/user", nil, "", "", token)
	if err != nil {
		return AuthUser{}, err
	}
	var user AuthUser
	if err := json.Unmarshal(body, &user); err != nil {
		return AuthUser{}, fmt.Errorf("decode Supabase auth user: %w", err)
	}
	if user.ID == "" {
		return AuthUser{}, fmt.Errorf("Supabase auth response did not contain id")
	}
	return user, nil
}

// UploadObject uploads binary data to Supabase Storage and returns its public URL.
func (c *Client) UploadObject(ctx context.Context, bucket, objectPath, contentType string, data []byte) (string, error) {
	cleanPath := strings.TrimLeft(objectPath, "/")
	target := fmt.Sprintf("%s/storage/v1/object/%s/%s", c.baseURL, url.PathEscape(bucket), cleanPath)

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, target, bytes.NewReader(data))
	if err != nil {
		return "", fmt.Errorf("create storage upload request: %w", err)
	}
	req.Header.Set("apikey", c.apiKey)
	req.Header.Set("Authorization", "Bearer "+c.serviceKey)
	req.Header.Set("Content-Type", contentType)
	req.Header.Set("x-upsert", "true")

	resp, err := c.httpClient.Do(req)
	if err != nil {
		return "", fmt.Errorf("Supabase storage upload failed: %w", err)
	}
	defer resp.Body.Close()

	respBody, err := io.ReadAll(resp.Body)
	if err != nil {
		return "", fmt.Errorf("read storage upload response: %w", err)
	}
	if resp.StatusCode < http.StatusOK || resp.StatusCode >= http.StatusMultipleChoices {
		return "", fmt.Errorf("Supabase storage returned HTTP %d: %s", resp.StatusCode, strings.TrimSpace(string(respBody)))
	}

	publicURL := fmt.Sprintf("%s/storage/v1/object/public/%s/%s", c.baseURL, bucket, cleanPath)
	return publicURL, nil
}

// CreateSignedURL generates a temporary signed URL for an object in a private bucket.
func (c *Client) CreateSignedURL(ctx context.Context, bucket, objectPath string, expiresInSeconds int) (string, error) {
	if expiresInSeconds <= 0 {
		expiresInSeconds = 3600
	}
	cleanPath := strings.TrimLeft(objectPath, "/")
	target := fmt.Sprintf("%s/storage/v1/object/sign/%s/%s", c.baseURL, url.PathEscape(bucket), cleanPath)

	payload, err := json.Marshal(map[string]int{"expiresIn": expiresInSeconds})
	if err != nil {
		return "", err
	}
	body, _, err := c.request(ctx, http.MethodPost, target, payload, "application/json", "", "")
	if err != nil {
		return "", fmt.Errorf("create signed url: %w", err)
	}
	var resp struct {
		SignedURL string `json:"signedURL"`
		SignedUrl string `json:"signedUrl"`
	}
	if err := json.Unmarshal(body, &resp); err != nil {
		return "", fmt.Errorf("decode signed url response: %w", err)
	}
	signed := resp.SignedURL
	if signed == "" {
		signed = resp.SignedUrl
	}
	if signed == "" {
		return "", fmt.Errorf("Supabase signed URL response was empty")
	}
	if strings.HasPrefix(signed, "http://") || strings.HasPrefix(signed, "https://") {
		return signed, nil
	}
	if strings.HasPrefix(signed, "/storage/v1") {
		return c.baseURL + signed, nil
	}
	return c.baseURL + "/storage/v1" + signed, nil
}

// DeleteObject deletes an object from Supabase Storage.
func (c *Client) DeleteObject(ctx context.Context, bucket, objectPath string) error {
	cleanPath := strings.TrimLeft(objectPath, "/")
	target := fmt.Sprintf("%s/storage/v1/object/%s/%s", c.baseURL, url.PathEscape(bucket), cleanPath)

	_, _, err := c.request(ctx, http.MethodDelete, target, nil, "", "", "")
	return err
}

func (c *Client) request(ctx context.Context, method, target string, body []byte, contentType, prefer, userToken string) ([]byte, http.Header, error) {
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
	if body != nil && contentType != "" {
		req.Header.Set("Content-Type", contentType)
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

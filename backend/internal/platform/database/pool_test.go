package database

import "testing"

func TestIsTransactionPooler(t *testing.T) {
	tests := []struct {
		name string
		url  string
		port uint16
		want bool
	}{
		{
			name: "supabase transaction pooler port 6543",
			url:  "postgres://postgres:pw@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres",
			port: 6543,
			want: true,
		},
		{
			name: "pgbouncer query param enabled",
			url:  "postgres://postgres:pw@db.example.supabase.co:5432/postgres?pgbouncer=true",
			port: 5432,
			want: true,
		},
		{
			name: "direct postgres session connection",
			url:  "postgres://postgres:pw@db.example.supabase.co:5432/postgres?sslmode=require",
			port: 5432,
			want: false,
		},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			if got := isTransactionPooler(tc.url, tc.port); got != tc.want {
				t.Fatalf("isTransactionPooler(%q, %d) = %v, want %v", tc.url, tc.port, got, tc.want)
			}
		})
	}
}

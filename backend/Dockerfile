# syntax=docker/dockerfile:1

FROM golang:1.25-alpine AS builder

WORKDIR /app

RUN apk add --no-cache ca-certificates git

COPY go.mod go.sum ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -ldflags="-s -w" -o /out/plantlog-api ./cmd/api

FROM alpine:3.21

RUN apk add --no-cache ca-certificates tzdata \
  && adduser -D -u 10001 plantlog

WORKDIR /app
COPY --from=builder /out/plantlog-api /app/plantlog-api

USER plantlog
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/health || exit 1

ENTRYPOINT ["/app/plantlog-api"]

package service

import (
	"context"
	"net/http"
	"sync/atomic"
	"time"

	"github.com/labstack/echo/v5"
)

type health struct {
	accepting   atomic.Bool
	check       func(context.Context) error
	pingTimeout time.Duration
}

func newHealth(check func(context.Context) error, timeout time.Duration) *health {
	probes := &health{check: check, pingTimeout: timeout}
	probes.accepting.Store(true)
	return probes
}

func (h *health) routes() *echo.Echo {
	router := echo.New()
	router.GET("/livez", h.live)
	router.GET("/readyz", h.ready)
	return router
}

func (h *health) live(request *echo.Context) error {
	return request.String(http.StatusOK, "ok\n")
}

func (h *health) ready(request *echo.Context) error {
	if !h.accepting.Load() {
		return request.String(http.StatusServiceUnavailable, "unavailable\n")
	}

	ctx, cancel := context.WithTimeout(request.Request().Context(), h.pingTimeout)
	defer cancel()
	if err := h.check(ctx); err != nil || ctx.Err() != nil || !h.accepting.Load() {
		return request.String(http.StatusServiceUnavailable, "unavailable\n")
	}
	return request.String(http.StatusOK, "ok\n")
}

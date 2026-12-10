package service

import (
	"context"
	"errors"
	"io"
	"log"
	"log/slog"
	"net"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/zocimek/pudelkowo/backend/internal/dbmeta"
	family "github.com/zocimek/pudelkowo/backend/internal/familyaccess/generated"
	"github.com/zocimek/pudelkowo/backend/internal/individualaccess/generated"
	"github.com/zocimek/pudelkowo/backend/internal/passwordcredential"
	"github.com/zocimek/pudelkowo/backend/internal/profilepreferences"
)

func Run() int {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	watchParent(os.LookupEnv, os.Stdin, stop)
	return run(ctx, os.LookupEnv, net.Listen, pgxpool.NewWithConfig, slog.New(slog.NewJSONHandler(os.Stderr, nil)))
}

// The QA supervisor owns the only writer to the child's input pipe.
func watchParent(lookup environment, pipe io.Reader, stop context.CancelFunc) {
	if value, _ := lookup("PUDELKOWO_QA_LIFELINE"); value == "1" {
		go func() {
			var signal [1]byte
			_, _ = pipe.Read(signal[:])
			stop()
		}()
	}
}

func run(
	ctx context.Context,
	lookup environment,
	listen func(string, string) (net.Listener, error),
	openPool func(context.Context, *pgxpool.Config) (*pgxpool.Pool, error),
	logger *slog.Logger,
) int {
	config, err := readSettings(lookup)
	if err != nil {
		logger.Error("invalid service settings", "reason", err.Error())
		return 1
	}

	listener, err := listen("tcp", config.address)
	if err != nil {
		if errors.Is(err, syscall.EADDRINUSE) {
			logger.Error("could not bind service listener", "setting", "HTTP_ADDR", "reason", "address in use")
		} else {
			logger.Error("could not bind service listener", "setting", "HTTP_ADDR")
		}
		return 1
	}

	// pgx creates connections lazily so the service can start during a database outage.
	pool, err := openPool(ctx, config.pool)
	if err != nil {
		_ = listener.Close()
		logger.Error("could not initialize database pool", "setting", "DATABASE_URL")
		return 1
	}

	var access generated.ServerInterface
	var familyAccess family.ServerInterface
	var preferenceAccess profilepreferences.Handler
	if config.access.origin != "" {
		handlers, closeMailbox, err := openAccountRoutes(pool, config.access, passwordcredential.Hash)
		if err != nil {
			_ = listener.Close()
			pool.Close()
			logger.Error("could not initialize synthetic account QA", "reason", err.Error())
			return 1
		}
		defer closeMailbox()
		access = handlers
		familyAccess = handlers
		preferenceAccess = handlers.WithLearner
	}
	logger.Info("service listener ready", "address", listener.Addr().String())
	readiness := schemaReadiness{read: func(ctx context.Context) (int32, *int64, error) {
		return dbmeta.ReadCompatibility(ctx, pool)
	}}
	probes := newHealth(readiness.check, config.pingTimeout)
	router := probes.routes()
	mountAccess(router, config.access.origin, access)
	mountFamilyAccess(router, config.access.origin, familyAccess)
	if preferenceAccess != nil {
		mountProfilePreferences(router, preferenceAccess)
	}
	if err := serve(ctx, listener, probes, router, pool.Close, config.shutdownTimeout); err != nil {
		logger.Error("service stopped with an error", "reason", err.Error())
		return 1
	}
	logger.Info("service stopped")
	return 0
}

func serve(
	ctx context.Context,
	listener net.Listener,
	probes *health,
	handler http.Handler,
	closePool func(),
	shutdownTimeout time.Duration,
) error {
	// Requests continue during the graceful drain and are cancelled at its deadline.
	requests, cancelRequests := context.WithCancel(context.WithoutCancel(ctx))
	defer cancelRequests()
	server := &http.Server{
		Handler:      handler,
		BaseContext:  func(net.Listener) context.Context { return requests },
		ReadTimeout:  5 * time.Second,
		WriteTimeout: probes.pingTimeout + 5*time.Second,
		IdleTimeout:  30 * time.Second,
		ErrorLog:     log.New(io.Discard, "", 0),
	}

	stopped := make(chan error, 1)
	go func() { stopped <- server.Serve(listener) }()

	serverError := http.ErrServerClosed
	select {
	case serverError = <-stopped:
	case <-ctx.Done():
	}
	probes.accepting.Store(false)
	deadline, cancelShutdown := context.WithTimeout(context.Background(), shutdownTimeout)
	defer cancelShutdown()

	// Leave time to cancel requests and close the pool within the overall budget.
	cleanupTime := min(shutdownTimeout/10, 100*time.Millisecond)
	end, _ := deadline.Deadline()
	drain, cancelDrain := context.WithDeadline(deadline, end.Add(-cleanupTime))
	drainError := server.Shutdown(drain)
	cancelDrain()
	cancelRequests()
	if drainError != nil {
		_ = server.Close()
	}

	// Pool.Close waits for borrowed connections. Share the overall shutdown budget.
	poolClosed := make(chan struct{})
	go func() {
		closePool()
		close(poolClosed)
	}()
	select {
	case <-poolClosed:
	case <-deadline.Done():
	}
	if deadline.Err() != nil || errors.Is(drainError, context.DeadlineExceeded) {
		return errors.New("shutdown deadline exceeded")
	}
	if drainError != nil {
		return errors.New("HTTP listener did not shut down cleanly")
	}
	if !errors.Is(serverError, http.ErrServerClosed) {
		return errors.New("HTTP listener stopped unexpectedly")
	}
	return nil
}

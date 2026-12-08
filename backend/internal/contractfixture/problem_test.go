package contractfixture

import (
	"bytes"
	"errors"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/labstack/echo/v5"
)

func TestFixtureHTTPError(t *testing.T) {
	const canary = "PRIVATE_VALIDATOR_DIAGNOSTIC"
	const invalidRequest = `{"type":"urn:pudelkowo:fixture:invalid-request","title":"Invalid request","status":400,"code":"invalid_request"}`

	for _, test := range []struct {
		name, body, contentType string
		err                     error
		status                  int
		committed               bool
	}{
		{
			name: "validator rejection", body: invalidRequest, contentType: "application/problem+json",
			err: echo.NewHTTPError(400, canary).Wrap(errors.New(canary)), status: 400,
		},
		{
			name: "binder rejection", body: invalidRequest, contentType: "application/problem+json",
			err: echo.ErrBadRequest.Wrap(errors.New(canary)), status: 400,
		},
		{
			name: "unclassified error", body: `{"message":"Internal Server Error"}`, contentType: "application/json",
			err: errors.New(canary), status: 500,
		},
		{
			name: "response already sent", body: `{"existing":true}`, contentType: "application/json",
			err: echo.ErrBadRequest.Wrap(errors.New(canary)), status: 200, committed: true,
		},
	} {
		t.Run(test.name, func(t *testing.T) {
			recorder := httptest.NewRecorder()
			ctx := echo.New().NewContext(httptest.NewRequest(http.MethodPost, "/fixture/1", nil), recorder)
			if test.committed {
				if err := ctx.JSONBlob(test.status, []byte(test.body)); err != nil {
					t.Fatal(err)
				}
			}
			fixtureHTTPError(ctx, test.err)
			if recorder.Code != test.status || !strings.HasPrefix(recorder.Header().Get("Content-Type"), test.contentType) {
				t.Fatalf("got %d %q, want %d %q", recorder.Code, recorder.Header().Get("Content-Type"), test.status, test.contentType)
			}
			assertWireJSON(t, recorder.Body.Bytes(), test.body)
		})
	}
}

type failingResponseWriter struct {
	*httptest.ResponseRecorder
}

func (failingResponseWriter) Write([]byte) (int, error) {
	return 0, errors.New("fixture client disconnected")
}

func TestFixtureHTTPErrorLogsWriteFailure(t *testing.T) {
	recorder := httptest.NewRecorder()
	ctx := echo.New().NewContext(httptest.NewRequest(http.MethodPost, "/fixture/1", nil), failingResponseWriter{recorder})
	var logs bytes.Buffer
	ctx.SetLogger(slog.New(slog.NewTextHandler(&logs, nil)))

	fixtureHTTPError(ctx, echo.ErrBadRequest)

	if recorder.Code != http.StatusBadRequest || !strings.Contains(logs.String(), "fixture client disconnected") {
		t.Fatalf("got %d and logs %q", recorder.Code, logs.String())
	}
}

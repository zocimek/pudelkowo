package main

import (
	"os"

	"github.com/zocimek/pudelkowo/backend/internal/service"
)

func main() {
	os.Exit(service.Run())
}

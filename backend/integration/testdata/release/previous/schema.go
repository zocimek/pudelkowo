package service

const (
	minGeneration   int32 = 1
	maxGeneration   int32 = 1
	minimumRevision int64 = 20261208000100
)

// RehearsalQuery is the previous release's frozen sentinel read.
const RehearsalQuery = "SELECT value FROM rehearsal.sentinel WHERE id = $1"

package service

const (
	minGeneration   int32 = 2
	maxGeneration   int32 = 2
	minimumRevision int64 = 20261208000300
)

const RehearsalQuery = "SELECT annotation FROM rehearsal.sentinel WHERE id = $1"

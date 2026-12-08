package service

const (
	minGeneration   int32 = 1
	maxGeneration   int32 = 2
	minimumRevision int64 = 20261208000200
)

// RehearsalQuery reads the annotation introduced at B.
const RehearsalQuery = "SELECT annotation FROM rehearsal.sentinel WHERE id = $1"

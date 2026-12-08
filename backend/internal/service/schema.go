package service

// This release depends on the singleton and history reads in dbmeta.ReadCompatibility.
// The floor is the first migration that provides those dependencies.
const (
	minGeneration   int32 = 1
	maxGeneration   int32 = 1
	minimumRevision int64 = 20261208000000
)

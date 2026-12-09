package service

import (
	"context"
	"errors"
)

type schemaReadiness struct {
	read func(context.Context) (int32, *int64, error)
}

func (s schemaReadiness) check(ctx context.Context) error {
	generation, revision, err := s.read(ctx)
	if err != nil {
		return err
	}
	if generation < minGeneration || generation > maxGeneration ||
		revision == nil || *revision < minimumRevision {
		return errors.New("incompatible database schema")
	}
	return nil
}

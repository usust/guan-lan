package api

import (
	"context"
	"errors"
	"log"
	"path/filepath"

	"github.com/gin-gonic/gin"
	"guanlan/internal/catalogfiles"
)

func (s *Server) syncCatalogs(ctx context.Context) error {
	s.catalogMu.Lock()
	defer s.catalogMu.Unlock()
	dir := filepath.Join(s.root.Path, "config")
	if !s.catalogReady {
		if err := catalogfiles.Initialize(ctx, s.auth.DB, dir); err != nil {
			return err
		}
		s.catalogReady = true
		return nil
	}
	return catalogfiles.Sync(ctx, s.auth.DB, dir)
}
func (s *Server) catalogFile(c *gin.Context) {
	kind := c.Param("kind")
	if !catalogfiles.Known(kind) {
		fail(c, 404, "UNKNOWN_CATALOG", "未知数据类别")
		return
	}
	if c.Request.Method == "POST" {
		if err := catalogfiles.Import(c.Request.Context(), s.auth.DB, kind, c.Request.Body); err != nil {
			if errors.Is(err, catalogfiles.ErrInvalid) {
				fail(c, 400, "INVALID_CATALOG", err.Error())
			} else {
				handleError(c, err)
			}
			return
		}
	}
	if err := s.syncCatalogs(c.Request.Context()); err != nil {
		log.Printf("sync catalog files: %v", err)
		if c.Request.Method == "POST" {
			fail(c, 500, "CATALOG_SYNC_PENDING", "数据已导入，服务器 YAML 文件等待重新同步")
		} else {
			handleError(c, err)
		}
		return
	}
	if c.Request.Method == "POST" {
		ok(c, 200, gin.H{"imported": true})
		return
	}
	data, err := catalogfiles.Export(c.Request.Context(), s.auth.DB, kind)
	if err != nil {
		handleError(c, err)
		return
	}
	ok(c, 200, gin.H{"yaml": string(data)})
}

package catalogfiles

import (
	"context"
	"database/sql"
	"fmt"
	"os"
	"path/filepath"
)

// Triggers record committed changes, including updates made through foreign keys. A failed
// file write leaves the marker in place so the next sync (or restart) retries it.
func Initialize(ctx context.Context, db *sql.DB, dir string) error {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if _, err = tx.ExecContext(ctx, "CREATE TABLE IF NOT EXISTS catalog_yaml_dirty(kind TEXT PRIMARY KEY)"); err != nil {
		return err
	}
	for kind, sections := range catalogs {
		for _, s := range sections {
			for _, op := range []string{"INSERT", "UPDATE", "DELETE"} {
				q := fmt.Sprintf("CREATE TRIGGER IF NOT EXISTS yaml_%s_%s AFTER %s ON %s BEGIN INSERT INTO catalog_yaml_dirty(kind) VALUES('%s') ON CONFLICT DO NOTHING; END", s.table, op, op, s.table, kind)
				if _, err = tx.ExecContext(ctx, q); err != nil {
					return err
				}
			}
		}
		if _, err = tx.ExecContext(ctx, "INSERT OR IGNORE INTO catalog_yaml_dirty VALUES(?)", kind); err != nil {
			return err
		}
	}
	if err = tx.Commit(); err != nil {
		return err
	}
	return Sync(ctx, db, dir)
}
func Sync(ctx context.Context, db *sql.DB, dir string) error {
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	rows, err := tx.QueryContext(ctx, "SELECT kind FROM catalog_yaml_dirty ORDER BY kind")
	if err != nil {
		return err
	}
	var dirty []string
	for rows.Next() {
		var kind string
		if err = rows.Scan(&kind); err != nil {
			rows.Close()
			return err
		}
		dirty = append(dirty, kind)
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return err
	}
	for _, kind := range dirty {
		if !Known(kind) {
			return fmt.Errorf("unknown catalog %q", kind)
		}
		data, err := encode(ctx, tx, kind)
		if err != nil {
			return err
		}
		if err = writeFile(dir, kind, data); err != nil {
			return err
		}
		if _, err = tx.ExecContext(ctx, "DELETE FROM catalog_yaml_dirty WHERE kind=?", kind); err != nil {
			return err
		}
	}
	return tx.Commit()
}
func writeFile(dir, kind string, data []byte) error {
	f, err := os.CreateTemp(dir, ".catalog-*")
	if err != nil {
		return err
	}
	defer os.Remove(f.Name())
	if _, err = f.Write(data); err == nil {
		err = f.Sync()
	}
	closeErr := f.Close()
	if err != nil {
		return err
	}
	if closeErr != nil {
		return closeErr
	}
	return os.Rename(f.Name(), filepath.Join(dir, kind+".yaml"))
}

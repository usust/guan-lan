package catalogfiles

import (
	"bytes"
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"slices"
	"strings"

	"gopkg.in/yaml.v3"
	"guanlan/internal/competition"
)

var ErrInvalid = errors.New("YAML 导入失败")

func invalid(format string, args ...any) error {
	return fmt.Errorf("%w：%s", ErrInvalid, fmt.Sprintf(format, args...))
}
func Import(ctx context.Context, db *sql.DB, kind string, r io.Reader) error {
	if !Known(kind) {
		return invalid("未知数据类别")
	}
	var doc document
	dec := yaml.NewDecoder(r)
	dec.KnownFields(true)
	if err := dec.Decode(&doc); err != nil {
		return invalid("无法读取 YAML：%v", err)
	}
	if err := dec.Decode(new(any)); err != io.EOF {
		return invalid("每个文件应只包含一份 YAML 文档")
	}
	sections := catalogs[kind]
	if doc.Schema != 1 || doc.Kind != kind || len(doc.Data) != len(sections) {
		return invalid("文件类别、格式版本或数据分区不匹配")
	}
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if _, err = tx.ExecContext(ctx, "PRAGMA defer_foreign_keys=ON"); err != nil {
		return err
	}
	// Keep existing taxonomy names referenced by live instances. Difficulty labels are a fixed scale;
	// replace them together to allow name swaps. Resources and archives are full catalog snapshots.
	if kind == "question-attributes" {
		if _, err = tx.ExecContext(ctx, "DELETE FROM difficulties; DELETE FROM legacy_difficulties; DELETE FROM manifest_difficulty_numbers"); err != nil {
			return err
		}
	} else {
		for i := len(sections) - 1; i >= 0; i-- {
			if _, err = tx.ExecContext(ctx, "DELETE FROM "+sections[i].table); err != nil {
				return err
			}
		}
	}
	for _, s := range sections {
		rows, ok := doc.Data[s.table]
		if !ok || rows == nil {
			return invalid("缺少列表 %s", s.table)
		}
		if err = insertRows(ctx, tx, s, rows); err != nil {
			return err
		}
	}
	if err = validateCatalog(ctx, tx, kind); err != nil {
		return err
	}
	var broken string
	err = tx.QueryRowContext(ctx, `SELECT "table" FROM pragma_foreign_key_check LIMIT 1`).Scan(&broken)
	if err == nil {
		return invalid("%s 中有无法匹配的引用，请检查资源版本和导入顺序", broken)
	}
	if !errors.Is(err, sql.ErrNoRows) {
		return err
	}
	return tx.Commit()
}
func insertRows(ctx context.Context, tx *sql.Tx, s section, rows []map[string]any) error {
	cols := columns(s)
	placeholders := make([]string, len(cols))
	for i := range cols {
		placeholders[i] = "?"
	}
	// Actor accounts and live competitions are outside the transfer. Preserve their links when present.
	for i, col := range cols {
		switch col {
		case "actor_id":
			placeholders[i] = "(SELECT id FROM users WHERE id=?)"
		case "set_id":
			placeholders[i] = "(SELECT id FROM challenge_sets WHERE id=?)"
		}
	}
	q := "INSERT INTO " + s.table + "(" + strings.Join(cols, ",") + ") VALUES(" + strings.Join(placeholders, ",") + ")"
	taxonomy := s.table == "question_types" || s.table == "knowledge_points"
	if taxonomy {
		q += " ON CONFLICT(name) DO UPDATE SET parent_name=excluded.parent_name,position=excluded.position"
	}
	stmt, err := tx.PrepareContext(ctx, q)
	if err != nil {
		return err
	}
	defer stmt.Close()
	seen := map[string]bool{}
	for i, row := range rows {
		if len(row) != len(cols) {
			return invalid("%s 第 %d 项字段不完整或有多余字段", s.table, i+1)
		}
		args := make([]any, len(cols))
		for j, col := range cols {
			field := col
			if col == "snapshot_json" {
				field = "snapshot"
			}
			value, ok := row[field]
			if !ok {
				return invalid("%s 第 %d 项缺少 %s", s.table, i+1, field)
			}
			arg, err := fieldValue(s, col, value)
			if err != nil {
				return invalid("%s 第 %d 项的 %s 无效", s.table, i+1, field)
			}
			args[j] = arg
		}
		if taxonomy {
			k := strings.ToLower(fmt.Sprint(args[0]))
			if seen[k] {
				return invalid("%s 第 %d 项标识重复", s.table, i+1)
			}
			seen[k] = true
		}
		_, err := stmt.ExecContext(ctx, args...)
		if err != nil {
			return invalid("%s 第 %d 项存在重复标识、无效值或引用冲突", s.table, i+1)
		}
	}
	return nil
}
func fieldValue(s section, col string, v any) (any, error) {
	if v == nil && slices.Contains(strings.Fields(s.fields), col+"?") {
		return nil, nil
	}
	switch col {
	case "snapshot_json":
		snapshot, ok := v.(map[string]any)
		if ok && snapshot != nil {
			data, err := json.Marshal(snapshot)
			if err == nil {
				var x competition.QuestionResourceContent
				dec := json.NewDecoder(bytes.NewReader(data))
				dec.DisallowUnknownFields()
				if dec.Decode(&x) == nil {
					return string(data), nil
				}
			}
		}
	case "number", "version", "position", "created_at", "starts_at", "ends_at", "resource_version", "deleted", "listed", "points":
		switch v.(type) {
		case int, int64:
			return v, nil
		}
	default:
		if str, ok := v.(string); ok {
			if col == "name" && (s.table == "question_types" || s.table == "knowledge_points") && !competition.ValidTaxonomyName(str, s.table == "question_types") {
				return nil, ErrInvalid
			}
			return str, nil
		}
	}
	return nil, ErrInvalid
}

func validateCatalog(ctx context.Context, tx *sql.Tx, kind string) error {
	var query, message string
	switch kind {
	case "question-attributes":
		for _, table := range []string{"question_types", "knowledge_points"} {
			q := fmt.Sprintf(`WITH RECURSIVE tree(name) AS (SELECT name FROM %[1]s WHERE parent_name IS NULL UNION SELECT c.name FROM %[1]s c JOIN tree p ON c.parent_name=p.name) SELECT EXISTS(SELECT name FROM %[1]s EXCEPT SELECT name FROM tree)`, table)
			var broken bool
			if err := tx.QueryRowContext(ctx, q).Scan(&broken); err != nil {
				return err
			}
			if broken {
				return invalid("%s 包含循环或缺少上级", table)
			}
		}
		query, message = `SELECT EXISTS(SELECT code,position FROM default_difficulty_levels EXCEPT SELECT code,position FROM difficulties) OR (SELECT count(*) FROM difficulties)<>9 OR EXISTS(SELECT 1 FROM difficulties WHERE length(trim(name)) NOT BETWEEN 1 AND 16 OR name<>trim(name) OR instr(name,char(10))+instr(name,char(9))+instr(name,char(13))>0)`, "难度须包含固定顺序的九个等级和有效名称"
	case "question-resources":
		query, message = `SELECT EXISTS(SELECT 1 FROM question_resources r JOIN question_resource_versions v ON v.resource_id=r.id WHERE r.id='' OR r.number<=0 OR v.version>r.version)`, "赛题资源编号或版本无效"
		rows, err := tx.QueryContext(ctx, `SELECT snapshot_json FROM current_question_resources`)
		if err != nil {
			return err
		}
		defer rows.Close()
		for rows.Next() {
			var snapshot string
			if err = rows.Scan(&snapshot); err != nil {
				return err
			}
			if err = competition.ValidateResourceSnapshot(ctx, tx, []byte(snapshot)); err != nil {
				return invalid("请先导入对应的题目属性配置，并检查赛题内容：%v", err)
			}
		}
		if err = rows.Err(); err != nil {
			return err
		}
	case "activity-archives":
		query, message = `SELECT EXISTS(SELECT 1 FROM activity_archives WHERE id='' OR trim(title)='') OR EXISTS(SELECT 1 FROM activity_archive_questions WHERE trim(title)='')`, "活动和用题须有名称"
	}
	var bad bool
	if err := tx.QueryRowContext(ctx, query).Scan(&bad); err != nil {
		return err
	}
	if bad {
		return invalid("%s", message)
	}
	return nil
}

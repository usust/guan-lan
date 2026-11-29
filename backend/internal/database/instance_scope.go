package database

// The caller validates ?1 as question, competition or both. Library sets own the
// source questions. Competition references have their own scores and environments.
const ResetSetIDs = `SELECT id FROM challenge_sets WHERE
 ?1='both' OR EXISTS (SELECT 1 FROM question_library WHERE set_id=challenge_sets.id) = (?1='question')`

const ResetOwnedQuestions = `SELECT id FROM challenges WHERE set_id IN (` + ResetSetIDs + `)`
const ResetQuestionIDs = ResetOwnedQuestions + ` UNION ALL SELECT id FROM challenges
 WHERE ?1='question' AND source_id IN (` + ResetOwnedQuestions + `)`
const ResetSubtaskIDs = `SELECT id FROM subtasks WHERE challenge_id IN (` + ResetQuestionIDs + `)`
const ResetRuntimeIDs = `SELECT id FROM runtime_instances WHERE challenge_id IN (` + ResetQuestionIDs + ` UNION ALL ` + ResetSubtaskIDs + `)`

ALTER TABLE survey_questions
ADD COLUMN answer_options JSON NULL
AFTER question_text;
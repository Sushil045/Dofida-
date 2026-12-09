ALTER TABLE studio.refunds
  DROP CONSTRAINT refunds_status_check,
  ADD CONSTRAINT refunds_status_check
    CHECK (status IN ('awaiting_review', 'declined', 'pending', 'unknown', 'succeeded', 'failed')),
  ADD COLUMN requested_by uuid REFERENCES studio.users(id),
  ADD COLUMN request_reason text,
  ADD COLUMN reviewed_by uuid REFERENCES studio.users(id),
  ADD CONSTRAINT refunds_separate_reviewer_check CHECK (
    ((requested_by IS NULL AND request_reason IS NULL) OR
      (requested_by IS NOT NULL AND request_reason IS NOT NULL AND length(trim(request_reason)) BETWEEN 1 AND 1000)) AND
    (reviewed_by IS NULL OR (requested_by IS NOT NULL AND reviewed_by <> requested_by)) AND
    (status <> 'awaiting_review' OR (requested_by IS NOT NULL AND reviewed_by IS NULL)) AND
    (status <> 'declined' OR reviewed_by IS NOT NULL) AND
    (status IN ('awaiting_review', 'declined') OR requested_by IS NULL OR reviewed_by IS NOT NULL)
  );

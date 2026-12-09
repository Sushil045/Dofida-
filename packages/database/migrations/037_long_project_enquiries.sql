ALTER TABLE studio.enquiries DROP CONSTRAINT enquiries_body_check;
ALTER TABLE studio.enquiries ADD CONSTRAINT enquiries_body_check
  CHECK (length(body) <= CASE WHEN kind='quote' THEN 40000 ELSE 10000 END);

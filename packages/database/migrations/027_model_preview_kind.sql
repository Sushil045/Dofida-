ALTER TABLE studio.assets DROP CONSTRAINT assets_kind_check,
  ADD CONSTRAINT assets_kind_check CHECK (kind IN ('image','video','document','archive','model'));

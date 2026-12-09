-- Meter photos (Đợt 16): a document can also belong to a meter reading row (owner_type READING, owner_id = meter_reading.id),
-- with one photo of the electricity meter and one of the water meter. Only the check constraints change.
ALTER TABLE document DROP CONSTRAINT ck_document_owner_type;
ALTER TABLE document DROP CONSTRAINT ck_document_kind;
ALTER TABLE document DROP CONSTRAINT ck_document_kind_owner;

ALTER TABLE document ADD CONSTRAINT ck_document_owner_type CHECK (owner_type IN ('TENANT', 'CONTRACT', 'READING'));
ALTER TABLE document ADD CONSTRAINT ck_document_kind CHECK (
    kind IN ('ID_FRONT', 'ID_BACK', 'CONTRACT_SCAN', 'OTHER', 'METER_ELECTRICITY', 'METER_WATER'));
ALTER TABLE document ADD CONSTRAINT ck_document_kind_owner CHECK (
    (owner_type = 'TENANT' AND kind IN ('ID_FRONT', 'ID_BACK', 'OTHER'))
    OR (owner_type = 'CONTRACT' AND kind IN ('CONTRACT_SCAN', 'OTHER'))
    OR (owner_type = 'READING' AND kind IN ('METER_ELECTRICITY', 'METER_WATER')));

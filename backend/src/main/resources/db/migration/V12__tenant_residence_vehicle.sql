-- Hometown, licence plate and temporary residence ("tạm trú") of a tenant; all optional.
-- temporary_residence_until NULL means the residence is not registered yet.
ALTER TABLE tenant ADD COLUMN hometown VARCHAR(100);
ALTER TABLE tenant ADD COLUMN license_plate VARCHAR(20);
ALTER TABLE tenant ADD COLUMN temporary_residence_until DATE;

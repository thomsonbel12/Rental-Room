-- Bank transfer info of the landlord, on the single settings row. All optional (NULL = not set).
ALTER TABLE billing_settings ADD COLUMN bank_name VARCHAR(100);
ALTER TABLE billing_settings ADD COLUMN bank_account_number VARCHAR(30);
ALTER TABLE billing_settings ADD COLUMN bank_account_holder VARCHAR(100);

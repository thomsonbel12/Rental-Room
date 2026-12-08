-- People living in the room besides the tenant named on the contract ("người ở cùng").
-- Deleting a contract deletes its occupant rows; a tenant listed here cannot be deleted (FK).
CREATE TABLE contract_occupant (
    contract_id BIGINT NOT NULL,
    tenant_id   BIGINT NOT NULL,
    PRIMARY KEY (contract_id, tenant_id),
    CONSTRAINT fk_contract_occupant_contract FOREIGN KEY (contract_id) REFERENCES contract (id) ON DELETE CASCADE,
    CONSTRAINT fk_contract_occupant_tenant FOREIGN KEY (tenant_id) REFERENCES tenant (id)
);

CREATE INDEX ix_contract_occupant_tenant ON contract_occupant (tenant_id);

package com.example.rentalroom.contract;

import com.example.rentalroom.tenant.Tenant;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.LocalDate;

/** One stay of a person under a contract: role, move-in date and (once they left) move-out date. */
@Entity
@Table(name = "contract_member")
public class ContractMember {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "contract_id", nullable = false)
    private Contract contract;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "tenant_id", nullable = false)
    private Tenant tenant;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private MemberRole role;

    @Column(name = "move_in_date", nullable = false)
    private LocalDate moveInDate;

    @Column(name = "move_out_date")
    private LocalDate moveOutDate;

    protected ContractMember() {
        // required by JPA
    }

    ContractMember(Contract contract, Tenant tenant, MemberRole role, LocalDate moveInDate) {
        this.contract = contract;
        this.tenant = tenant;
        this.role = role;
        this.moveInDate = moveInDate;
    }

    /** Still living there (no move-out date yet). */
    public boolean isCurrent() {
        return moveOutDate == null;
    }

    public void moveOut(LocalDate date) {
        this.moveOutDate = date;
    }

    public void clearMoveOut() {
        this.moveOutDate = null;
    }

    public void setRole(MemberRole role) {
        this.role = role;
    }

    public Long getId() {
        return id;
    }

    public Contract getContract() {
        return contract;
    }

    public Tenant getTenant() {
        return tenant;
    }

    public MemberRole getRole() {
        return role;
    }

    public LocalDate getMoveInDate() {
        return moveInDate;
    }

    public LocalDate getMoveOutDate() {
        return moveOutDate;
    }
}

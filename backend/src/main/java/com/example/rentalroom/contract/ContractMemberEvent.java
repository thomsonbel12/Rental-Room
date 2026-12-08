package com.example.rentalroom.contract;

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

/**
 * One member change made after the contract was created, logged so the latest one can be undone.
 * member = the person added / moved out / receiving the contract; previousHolder = the old HOLDER row
 * (TRANSFER only).
 */
@Entity
@Table(name = "contract_member_event")
public class ContractMemberEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "contract_id", nullable = false)
    private Contract contract;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private MemberEventType type;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "member_id", nullable = false)
    private ContractMember member;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "previous_holder_id")
    private ContractMember previousHolder;

    @Column(name = "happened_on", nullable = false)
    private LocalDate happenedOn;

    protected ContractMemberEvent() {
        // required by JPA
    }

    public ContractMemberEvent(Contract contract, MemberEventType type, ContractMember member,
            ContractMember previousHolder, LocalDate happenedOn) {
        this.contract = contract;
        this.type = type;
        this.member = member;
        this.previousHolder = previousHolder;
        this.happenedOn = happenedOn;
    }

    public Long getId() {
        return id;
    }

    public Contract getContract() {
        return contract;
    }

    public MemberEventType getType() {
        return type;
    }

    public ContractMember getMember() {
        return member;
    }

    public ContractMember getPreviousHolder() {
        return previousHolder;
    }

    public LocalDate getHappenedOn() {
        return happenedOn;
    }
}

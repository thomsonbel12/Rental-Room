package com.example.rentalroom.contract;

import com.example.rentalroom.room.Room;
import com.example.rentalroom.tenant.Tenant;
import jakarta.persistence.CascadeType;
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
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "contract")
public class Contract {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "room_id", nullable = false)
    private Room room;

    /** The current holder (người đứng tên); changes on a transfer. */
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "tenant_id", nullable = false)
    private Tenant tenant;

    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;

    @Column(name = "end_date")
    private LocalDate endDate;

    @Column(name = "expected_end_date")
    private LocalDate expectedEndDate;

    @Column(name = "monthly_rent", nullable = false)
    private long monthlyRent;

    @Column(nullable = false)
    private long deposit;

    @Column(name = "start_electricity", nullable = false)
    private long startElectricity;

    @Column(name = "start_water", nullable = false)
    private long startWater;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private ContractStatus status;

    /** Equals the room id while ACTIVE, null once ENDED. The DB has a UNIQUE constraint on it. */
    @Column(name = "active_room_id", unique = true)
    private Long activeRoomId;

    /** Everyone who lives or lived here under this contract, the holder included. */
    @OneToMany(mappedBy = "contract", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("moveInDate, id")
    private List<ContractMember> members = new ArrayList<>();

    /** Who received the deposit back, once the contract has ended (null = not refunded yet). */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "deposit_refunded_to")
    private Tenant depositRefundedTo;

    @Column(name = "deposit_refunded_date")
    private LocalDate depositRefundedDate;

    protected Contract() {
        // required by JPA
    }

    /** The holder moves in on the start date. */
    public Contract(Room room, Tenant tenant, LocalDate startDate, long monthlyRent, long deposit,
            long startElectricity, long startWater, LocalDate expectedEndDate) {
        this.room = room;
        this.tenant = tenant;
        this.startDate = startDate;
        this.monthlyRent = monthlyRent;
        this.deposit = deposit;
        this.startElectricity = startElectricity;
        this.startWater = startWater;
        this.expectedEndDate = expectedEndDate;
        this.status = ContractStatus.ACTIVE;
        this.activeRoomId = room.getId();
        addMember(tenant, MemberRole.HOLDER, startDate);
    }

    public ContractMember addMember(Tenant tenant, MemberRole role, LocalDate moveIn) {
        ContractMember member = new ContractMember(this, tenant, role, moveIn);
        members.add(member);
        return member;
    }

    /** Deletes the member row (orphan removal); used to undo adding a person. */
    public void removeMember(ContractMember member) {
        members.remove(member);
    }

    /** Members still living here. */
    public List<ContractMember> currentMembers() {
        return members.stream().filter(ContractMember::isCurrent).toList();
    }

    /**
     * The earliest day the contract may end: the latest move-in or recorded move-out date of any member
     * (at least the start date). Ending earlier would give someone a move-out before their move-in.
     */
    public LocalDate earliestEndDate() {
        LocalDate earliest = startDate;
        for (ContractMember member : members) {
            if (member.getMoveInDate().isAfter(earliest)) {
                earliest = member.getMoveInDate();
            }
            if (member.getMoveOutDate() != null && member.getMoveOutDate().isAfter(earliest)) {
                earliest = member.getMoveOutDate();
            }
        }
        return earliest;
    }

    /** Puts the contract in another person's name (the member rows are updated by the caller). */
    public void changeHolder(Tenant newHolder) {
        this.tenant = newHolder;
    }

    /** Ends the contract, moves everyone out and frees the room for a new active contract. */
    public void end(LocalDate endDate) {
        this.endDate = endDate;
        this.status = ContractStatus.ENDED;
        this.activeRoomId = null;
        for (ContractMember member : currentMembers()) {
            member.moveOut(endDate);
        }
    }

    /** Records who got the deposit back; marking again overwrites (to fix a wrong person or date). */
    public void markDepositRefunded(Tenant receiver, LocalDate date) {
        this.depositRefundedTo = receiver;
        this.depositRefundedDate = date;
    }

    public void clearDepositRefund() {
        this.depositRefundedTo = null;
        this.depositRefundedDate = null;
    }

    public Long getId() {
        return id;
    }

    public Room getRoom() {
        return room;
    }

    public Tenant getTenant() {
        return tenant;
    }

    public LocalDate getStartDate() {
        return startDate;
    }

    public LocalDate getEndDate() {
        return endDate;
    }

    public LocalDate getExpectedEndDate() {
        return expectedEndDate;
    }

    public long getMonthlyRent() {
        return monthlyRent;
    }

    public long getDeposit() {
        return deposit;
    }

    public long getStartElectricity() {
        return startElectricity;
    }

    public long getStartWater() {
        return startWater;
    }

    public ContractStatus getStatus() {
        return status;
    }

    public List<ContractMember> getMembers() {
        return List.copyOf(members);
    }

    public Tenant getDepositRefundedTo() {
        return depositRefundedTo;
    }

    public LocalDate getDepositRefundedDate() {
        return depositRefundedDate;
    }

    public Long getActiveRoomId() {
        return activeRoomId;
    }
}

package com.example.rentalroom.contract;

import com.example.rentalroom.room.Room;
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
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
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

    /** People living in the room besides the named tenant; chosen when the contract is created. */
    @ManyToMany
    @JoinTable(name = "contract_occupant",
            joinColumns = @JoinColumn(name = "contract_id"),
            inverseJoinColumns = @JoinColumn(name = "tenant_id"))
    @OrderBy("fullName")
    private List<Tenant> occupants = new ArrayList<>();

    protected Contract() {
        // required by JPA
    }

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
    }

    public void addOccupants(List<Tenant> tenants) {
        occupants.addAll(tenants);
        occupants.sort(Comparator.comparing(Tenant::getFullName));
    }

    /** Ends the contract and frees the room for a new active contract. */
    public void end(LocalDate endDate) {
        this.endDate = endDate;
        this.status = ContractStatus.ENDED;
        this.activeRoomId = null;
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

    public List<Tenant> getOccupants() {
        return List.copyOf(occupants);
    }

    public Long getActiveRoomId() {
        return activeRoomId;
    }
}

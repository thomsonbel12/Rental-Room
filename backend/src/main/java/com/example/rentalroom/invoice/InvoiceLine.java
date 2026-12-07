package com.example.rentalroom.invoice;

import com.example.rentalroom.billing.BillLine;
import com.example.rentalroom.billing.LineType;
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

/** One stored line of an invoice. position keeps the order the calculator produced. */
@Entity
@Table(name = "invoice_line")
public class InvoiceLine {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "invoice_id", nullable = false)
    private Invoice invoice;

    @Column(nullable = false)
    private int position;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private LineType type;

    @Column(nullable = false, length = 100)
    private String description;

    @Column(nullable = false)
    private long quantity;

    @Column(name = "unit_price", nullable = false)
    private long unitPrice;

    @Column(nullable = false)
    private long amount;

    protected InvoiceLine() {
        // required by JPA
    }

    InvoiceLine(Invoice invoice, int position, BillLine line) {
        this.invoice = invoice;
        this.position = position;
        this.type = line.type();
        this.description = line.description();
        this.quantity = line.quantity();
        this.unitPrice = line.unitPrice();
        this.amount = line.amount();
    }

    public Long getId() {
        return id;
    }

    public int getPosition() {
        return position;
    }

    public LineType getType() {
        return type;
    }

    public String getDescription() {
        return description;
    }

    public long getQuantity() {
        return quantity;
    }

    public long getUnitPrice() {
        return unitPrice;
    }

    public long getAmount() {
        return amount;
    }
}

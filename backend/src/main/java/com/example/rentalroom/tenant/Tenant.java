package com.example.rentalroom.tenant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "tenant")
public class Tenant {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "full_name", nullable = false, length = 100)
    private String fullName;

    @Column(nullable = false, length = 10)
    private String phone;

    @Column(name = "id_number", length = 12)
    private String idNumber;

    protected Tenant() {
        // required by JPA
    }

    public Tenant(String fullName, String phone, String idNumber) {
        this.fullName = fullName;
        this.phone = phone;
        this.idNumber = idNumber;
    }

    public Long getId() {
        return id;
    }

    public String getFullName() {
        return fullName;
    }

    public String getPhone() {
        return phone;
    }

    public String getIdNumber() {
        return idNumber;
    }

    public void update(String fullName, String phone, String idNumber) {
        this.fullName = fullName;
        this.phone = phone;
        this.idNumber = idNumber;
    }
}

package com.example.rentalroom.settings;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FixedFeeRepository extends JpaRepository<FixedFee, Long> {

    List<FixedFee> findAllByOrderByPositionAsc();
}

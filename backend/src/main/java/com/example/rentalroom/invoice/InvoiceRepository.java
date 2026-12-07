package com.example.rentalroom.invoice;

import java.time.YearMonth;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface InvoiceRepository extends JpaRepository<Invoice, Long> {

    boolean existsByRoomIdAndPeriod(Long roomId, YearMonth period);

    List<Invoice> findAllByPeriodOrderByRoomCodeAsc(YearMonth period);
}

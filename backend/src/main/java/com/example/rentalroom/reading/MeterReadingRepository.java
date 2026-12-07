package com.example.rentalroom.reading;

import java.time.YearMonth;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface MeterReadingRepository extends JpaRepository<MeterReading, Long> {

    Optional<MeterReading> findByRoomIdAndPeriod(Long roomId, YearMonth period);

    /**
     * Readings of the room with from <= period < before, latest first.
     * Periods are stored as "YYYY-MM" text, so comparing them is chronological.
     */
    @Query("""
            select r from MeterReading r
            where r.room.id = :roomId
              and r.period >= :from
              and r.period < :before
            order by r.period desc
            """)
    List<MeterReading> findLatestBefore(@Param("roomId") Long roomId, @Param("from") YearMonth from,
            @Param("before") YearMonth before, Limit limit);
}

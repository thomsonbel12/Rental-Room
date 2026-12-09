package com.example.rentalroom.invoice;

import java.time.YearMonth;
import java.util.List;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface InvoiceRepository extends JpaRepository<Invoice, Long> {

    boolean existsByRoomIdAndPeriod(Long roomId, YearMonth period);

    /** Periods are stored as "YYYY-MM" text, so comparing them as text is chronological order. */
    @Query("select count(i) > 0 from Invoice i where i.room.id = :roomId and i.period >= :period")
    boolean existsByRoomIdAndPeriodGreaterThanEqual(@Param("roomId") Long roomId, @Param("period") YearMonth period);

    /** The earliest invoice of the room in the period or later, or empty when there is none. */
    @Query("select i.period from Invoice i where i.room.id = :roomId and i.period >= :period order by i.period asc")
    List<YearMonth> findPeriodsFrom(@Param("roomId") Long roomId, @Param("period") YearMonth period, Limit limit);

    List<Invoice> findAllByPeriodOrderByRoomCodeAsc(YearMonth period);

    /** Room, period, total and status of every invoice billed from first to last (both inclusive), one query. */
    @Query("""
            select new com.example.rentalroom.invoice.InvoicePeriodTotal(i.room.id, i.period, i.total, i.status)
            from Invoice i
            where i.period >= :first and i.period <= :last
            """)
    List<InvoicePeriodTotal> findTotalsBetween(@Param("first") YearMonth first, @Param("last") YearMonth last);

    List<Invoice> findAllByRoomIdOrderByPeriodDesc(Long roomId);

    /** Phòng còn nợ: có hoá đơn chưa thu (của bất kỳ tháng nào). */
    boolean existsByRoomIdAndStatus(Long roomId, InvoiceStatus status);
}

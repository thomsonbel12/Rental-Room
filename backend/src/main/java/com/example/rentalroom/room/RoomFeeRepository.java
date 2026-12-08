package com.example.rentalroom.room;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface RoomFeeRepository extends JpaRepository<RoomFee, Long> {

    List<RoomFee> findAllByRoomIdOrderByPositionAsc(Long roomId);

    @Modifying
    @Query("delete from RoomFee f where f.roomId = :roomId")
    void deleteAllByRoomId(@Param("roomId") Long roomId);
}

package com.example.rentalroom.amenity;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface RoomAmenityRepository extends JpaRepository<RoomAmenity, Long> {

    @Query("select ra from RoomAmenity ra join fetch ra.amenity where ra.roomId = :roomId order by ra.position")
    List<RoomAmenity> findAllByRoomIdOrderByPositionAsc(@Param("roomId") Long roomId);

    boolean existsByAmenityId(Long amenityId);

    @Modifying(flushAutomatically = true)
    @Query("delete from RoomAmenity ra where ra.roomId = :roomId")
    void deleteAllByRoomId(@Param("roomId") Long roomId);
}

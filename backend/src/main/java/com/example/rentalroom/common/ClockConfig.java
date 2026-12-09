package com.example.rentalroom.common;

import java.time.Clock;
import java.time.ZoneId;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class ClockConfig {

    /** The landlord's time zone: "today" and "this month" must not depend on where the server runs. */
    public static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    /** One shared clock so services can ask "what day is today?" and tests can fix the answer. */
    @Bean
    public Clock clock() {
        return Clock.system(ZONE);
    }
}

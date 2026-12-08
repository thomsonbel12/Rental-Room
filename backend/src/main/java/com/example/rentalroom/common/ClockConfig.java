package com.example.rentalroom.common;

import java.time.Clock;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class ClockConfig {

    /** One shared clock so services can ask "what day is today?" and tests can fix the answer. */
    @Bean
    public Clock clock() {
        return Clock.systemDefaultZone();
    }
}

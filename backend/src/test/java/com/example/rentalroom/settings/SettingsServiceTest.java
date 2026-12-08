package com.example.rentalroom.settings;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.rentalroom.billing.FeeItem;
import com.example.rentalroom.settings.dto.BillingSettingsRequest;
import com.example.rentalroom.settings.dto.BillingSettingsResponse;
import com.example.rentalroom.settings.dto.FixedFeeRequest;
import com.example.rentalroom.settings.dto.PaymentSettingsRequest;
import com.example.rentalroom.settings.dto.PaymentSettingsResponse;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

/** Uses the real H2 database + Flyway; each test rolls back so other tests see the seeded data. */
@SpringBootTest
@Transactional
class SettingsServiceTest {

    @Autowired
    SettingsService settingsService;

    @Test
    void getReturnsSeededDefaults() {
        BillingSettingsResponse settings = settingsService.get();

        assertThat(settings.electricityPrice()).isEqualTo(3500);
        assertThat(settings.waterPrice()).isEqualTo(20000);
        assertThat(settings.fixedFees()).containsExactly(
                new FeeItem("Internet", 100000),
                new FeeItem("Rác, vệ sinh", 30000));
    }

    @Test
    void updateReplacesFeesInOrder() {
        BillingSettingsRequest request = new BillingSettingsRequest(4000, 25000, List.of(
                new FixedFeeRequest("  Gửi xe ", 50000),
                new FixedFeeRequest("Internet", 120000)));

        settingsService.update(request);
        BillingSettingsResponse settings = settingsService.get();

        assertThat(settings.electricityPrice()).isEqualTo(4000);
        assertThat(settings.waterPrice()).isEqualTo(25000);
        assertThat(settings.fixedFees()).containsExactly(
                new FeeItem("Gửi xe", 50000),
                new FeeItem("Internet", 120000));
    }

    @Test
    void updateWithEmptyListRemovesAllFees() {
        settingsService.update(new BillingSettingsRequest(3500, 20000, List.of()));

        assertThat(settingsService.get().fixedFees()).isEmpty();
    }

    @Test
    void paymentSettingsAreEmptyByDefault() {
        assertThat(settingsService.getPayment()).isEqualTo(new PaymentSettingsResponse(null, null, null));
    }

    @Test
    void updatePaymentTrimsValuesAndStoresBlankAsNull() {
        settingsService.updatePayment(new PaymentSettingsRequest("  Ngân hàng Thử ", " 0000 1111 ", "   "));

        assertThat(settingsService.getPayment())
                .isEqualTo(new PaymentSettingsResponse("Ngân hàng Thử", "0000 1111", null));
    }

    @Test
    void updatingPricesKeepsPaymentSettings() {
        settingsService.updatePayment(new PaymentSettingsRequest("Ngân hàng Thử", "0000", "CHU TRO THU"));

        settingsService.update(new BillingSettingsRequest(3500, 20000, List.of()));

        assertThat(settingsService.getPayment())
                .isEqualTo(new PaymentSettingsResponse("Ngân hàng Thử", "0000", "CHU TRO THU"));
    }
}

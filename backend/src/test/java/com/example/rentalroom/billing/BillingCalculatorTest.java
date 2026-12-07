package com.example.rentalroom.billing;

import static com.example.rentalroom.billing.LineType.ELECTRICITY;
import static com.example.rentalroom.billing.LineType.FIXED_FEE;
import static com.example.rentalroom.billing.LineType.RENT;
import static com.example.rentalroom.billing.LineType.WATER;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.example.rentalroom.common.BusinessException;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

class BillingCalculatorTest {

    private static final List<FeeItem> FEES =
            List.of(new FeeItem("Internet", 100_000), new FeeItem("Rác, vệ sinh", 30_000));

    private final BillingCalculator calc = new BillingCalculator();

    @Test
    void calculatesTypicalMonth() {
        // 2_500_000 + (1325-1200)*3_500 + (352-340)*20_000 + 100_000 + 30_000 = 3_307_500
        var r = calc.calculate(new BillingInput(2_500_000, 1200, 1325, 340, 352, 3_500, 20_000, FEES));

        assertThat(r.total()).isEqualTo(3_307_500);
        assertThat(r.lines()).extracting(BillLine::type)
                .containsExactly(RENT, ELECTRICITY, WATER, FIXED_FEE, FIXED_FEE);
        assertThat(r.lines().get(0)).isEqualTo(new BillLine(RENT, "Tiền phòng", 1, 2_500_000, 2_500_000));
        assertThat(r.lines().get(1)).isEqualTo(new BillLine(ELECTRICITY, "Điện", 125, 3_500, 437_500));
        assertThat(r.lines().get(2)).isEqualTo(new BillLine(WATER, "Nước", 12, 20_000, 240_000));
        assertThat(r.lines().get(3)).isEqualTo(new BillLine(FIXED_FEE, "Internet", 1, 100_000, 100_000));
    }

    @Test
    void zeroUsageStillChargesRentAndFees() {
        var r = calc.calculate(new BillingInput(2_500_000, 1200, 1200, 340, 340, 3_500, 20_000, FEES));

        assertThat(r.total()).isEqualTo(2_630_000);
        assertThat(r.lines().get(1)).isEqualTo(new BillLine(ELECTRICITY, "Điện", 0, 3_500, 0));
        assertThat(r.lines().get(2)).isEqualTo(new BillLine(WATER, "Nước", 0, 20_000, 0));
    }

    @Test
    void noFixedFees() {
        var r = calc.calculate(new BillingInput(2_500_000, 1200, 1325, 340, 352, 3_500, 20_000, List.of()));

        assertThat(r.lines()).extracting(BillLine::type).containsExactly(RENT, ELECTRICITY, WATER);
        assertThat(r.total()).isEqualTo(3_177_500);
    }

    @Test
    void rejectsElectricityDecrease() {
        var input = new BillingInput(2_500_000, 1325, 1200, 340, 352, 3_500, 20_000, FEES);

        assertBadRequest(input, "Chỉ số điện mới (1200) nhỏ hơn chỉ số cũ (1325)");
    }

    @Test
    void rejectsWaterDecrease() {
        var input = new BillingInput(2_500_000, 1200, 1325, 352, 340, 3_500, 20_000, FEES);

        assertBadRequest(input, "Chỉ số nước mới (340) nhỏ hơn chỉ số cũ (352)");
    }

    @Test
    void rejectsNegativeInputs() {
        String message = "Dữ liệu tính tiền không được âm";

        assertBadRequest(new BillingInput(2_500_000, 1200, 1325, 340, 352, -1, 20_000, FEES), message);
        assertBadRequest(new BillingInput(2_500_000, 1200, 1325, 340, 352, 3_500, -1, FEES), message);
        assertBadRequest(new BillingInput(-1, 1200, 1325, 340, 352, 3_500, 20_000, FEES), message);
        assertBadRequest(new BillingInput(2_500_000, -5, 1325, 340, 352, 3_500, 20_000, FEES), message);
        assertBadRequest(new BillingInput(2_500_000, 1200, 1325, 340, 352, 3_500, 20_000,
                List.of(new FeeItem("Internet", -100_000))), message);
    }

    @Test
    void overflowIsRejectedNotWrapped() {
        var input = new BillingInput(2_500_000, 0, Long.MAX_VALUE / 2, 340, 352, 3_500, 20_000, FEES);

        assertBadRequest(input, "Số tiền vượt giới hạn cho phép");
    }

    @Test
    void totalEqualsSumOfLines() {
        List<BillingInput> inputs = List.of(
                new BillingInput(2_500_000, 1200, 1325, 340, 352, 3_500, 20_000, FEES),
                new BillingInput(2_500_000, 1200, 1200, 340, 340, 3_500, 20_000, FEES),
                new BillingInput(2_500_000, 1200, 1325, 340, 352, 3_500, 20_000, List.of()),
                new BillingInput(0, 0, 0, 0, 0, 0, 0, null),
                new BillingInput(1_000_000_000, 0, 1_000_000, 0, 100_000, 4_000, 25_000, FEES));

        for (BillingInput input : inputs) {
            var r = calc.calculate(input);
            assertThat(r.total()).isEqualTo(r.lines().stream().mapToLong(BillLine::amount).sum());
        }
    }

    private void assertBadRequest(BillingInput input, String message) {
        assertThatThrownBy(() -> calc.calculate(input))
                .isInstanceOfSatisfying(BusinessException.class, e -> {
                    assertThat(e.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                    assertThat(e.getMessage()).isEqualTo(message);
                });
    }
}

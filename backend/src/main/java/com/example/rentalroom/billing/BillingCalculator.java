package com.example.rentalroom.billing;

import com.example.rentalroom.common.BusinessException;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Component;

/**
 * The only place in the system where money is computed.
 * Pure logic: no database, no Spring beans. All arithmetic is overflow-checked.
 */
@Component
public class BillingCalculator {

    public BillingResult calculate(BillingInput input) {
        List<FeeItem> fees = input.fixedFees() == null ? List.of() : input.fixedFees();

        rejectNegatives(input, fees);
        rejectDecreasingReadings(input);

        try {
            return buildResult(input, fees);
        } catch (ArithmeticException e) {
            throw BusinessException.badRequest("Số tiền vượt giới hạn cho phép");
        }
    }

    private BillingResult buildResult(BillingInput input, List<FeeItem> fees) {
        long electricityUsed = Math.subtractExact(input.electricityNew(), input.electricityOld());
        long waterUsed = Math.subtractExact(input.waterNew(), input.waterOld());

        List<BillLine> lines = new ArrayList<>();
        lines.add(new BillLine(LineType.RENT, "Tiền phòng", 1, input.monthlyRent(), input.monthlyRent()));
        lines.add(usageLine(LineType.ELECTRICITY, "Điện", electricityUsed, input.electricityPrice()));
        lines.add(usageLine(LineType.WATER, "Nước", waterUsed, input.waterPrice()));
        for (FeeItem fee : fees) {
            lines.add(new BillLine(LineType.FIXED_FEE, fee.name(), 1, fee.amount(), fee.amount()));
        }

        long total = 0;
        for (BillLine line : lines) {
            total = Math.addExact(total, line.amount());
        }
        return new BillingResult(List.copyOf(lines), total);
    }

    private BillLine usageLine(LineType type, String description, long used, long unitPrice) {
        return new BillLine(type, description, used, unitPrice, Math.multiplyExact(used, unitPrice));
    }

    private void rejectNegatives(BillingInput input, List<FeeItem> fees) {
        boolean negative = input.monthlyRent() < 0
                || input.electricityOld() < 0 || input.electricityNew() < 0
                || input.waterOld() < 0 || input.waterNew() < 0
                || input.electricityPrice() < 0 || input.waterPrice() < 0
                || fees.stream().anyMatch(fee -> fee.amount() < 0);
        if (negative) {
            throw BusinessException.badRequest("Dữ liệu tính tiền không được âm");
        }
    }

    private void rejectDecreasingReadings(BillingInput input) {
        if (input.electricityNew() < input.electricityOld()) {
            throw BusinessException.badRequest("Chỉ số điện mới (" + input.electricityNew()
                    + ") nhỏ hơn chỉ số cũ (" + input.electricityOld() + ")");
        }
        if (input.waterNew() < input.waterOld()) {
            throw BusinessException.badRequest("Chỉ số nước mới (" + input.waterNew()
                    + ") nhỏ hơn chỉ số cũ (" + input.waterOld() + ")");
        }
    }
}

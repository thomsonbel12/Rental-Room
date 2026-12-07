package com.example.rentalroom.billing;

import java.util.List;

/** Everything needed to bill one room for one month. Money values are VND. */
public record BillingInput(
        long monthlyRent,
        long electricityOld,
        long electricityNew,
        long waterOld,
        long waterNew,
        long electricityPrice,
        long waterPrice,
        List<FeeItem> fixedFees) {
}

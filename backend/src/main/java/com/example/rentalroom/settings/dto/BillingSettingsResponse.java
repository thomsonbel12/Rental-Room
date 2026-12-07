package com.example.rentalroom.settings.dto;

import com.example.rentalroom.billing.FeeItem;
import java.util.List;

public record BillingSettingsResponse(long electricityPrice, long waterPrice, List<FeeItem> fixedFees) {
}

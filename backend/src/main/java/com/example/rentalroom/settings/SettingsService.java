package com.example.rentalroom.settings;

import com.example.rentalroom.billing.FeeItem;
import com.example.rentalroom.settings.dto.BillingSettingsRequest;
import com.example.rentalroom.settings.dto.BillingSettingsResponse;
import com.example.rentalroom.settings.dto.FixedFeeRequest;
import com.example.rentalroom.settings.dto.PaymentSettingsRequest;
import com.example.rentalroom.settings.dto.PaymentSettingsResponse;
import java.util.List;
import java.util.regex.Pattern;
import java.util.stream.IntStream;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SettingsService {

    private final BillingSettingsRepository settingsRepository;
    private final FixedFeeRepository fixedFeeRepository;

    public SettingsService(BillingSettingsRepository settingsRepository, FixedFeeRepository fixedFeeRepository) {
        this.settingsRepository = settingsRepository;
        this.fixedFeeRepository = fixedFeeRepository;
    }

    @Transactional(readOnly = true)
    public BillingSettingsResponse get() {
        return toResponse(loadSettings());
    }

    /** Updates the prices and replaces the whole fee list, keeping the order of the request. */
    @Transactional
    public BillingSettingsResponse update(BillingSettingsRequest request) {
        BillingSettings settings = loadSettings();
        settings.update(request.electricityPrice(), request.waterPrice());

        fixedFeeRepository.deleteAllInBatch();
        List<FixedFeeRequest> fees = request.fixedFees();
        List<FixedFee> newFees = IntStream.range(0, fees.size())
                .mapToObj(i -> new FixedFee(fees.get(i).name().trim(), fees.get(i).amount(), i))
                .toList();
        fixedFeeRepository.saveAll(newFees);

        return toResponse(settings);
    }

    @Transactional(readOnly = true)
    public PaymentSettingsResponse getPayment() {
        return toPaymentResponse(loadSettings());
    }

    /** Replaces the bank transfer info; values are trimmed and blank ones stored as null. */
    @Transactional
    public PaymentSettingsResponse updatePayment(PaymentSettingsRequest request) {
        BillingSettings settings = loadSettings();
        settings.updatePayment(
                blankToNull(request.bankName()),
                blankToNull(request.bankAccountNumber()),
                blankToNull(request.bankAccountHolder()));
        return toPaymentResponse(settings);
    }

    /** Leading / trailing whitespace incl. Unicode spaces (NBSP U+00A0, ideographic U+3000) that strip() misses. */
    private static final Pattern EDGE_SPACES = Pattern.compile("^[\\s\\p{Z}]+|[\\s\\p{Z}]+$");

    private static String blankToNull(String value) {
        if (value == null) {
            return null;
        }
        String stripped = EDGE_SPACES.matcher(value.strip()).replaceAll("");
        return stripped.isEmpty() ? null : stripped;
    }

    private static PaymentSettingsResponse toPaymentResponse(BillingSettings settings) {
        return new PaymentSettingsResponse(
                settings.getBankName(), settings.getBankAccountNumber(), settings.getBankAccountHolder());
    }

    private BillingSettings loadSettings() {
        return settingsRepository.findById(BillingSettings.SINGLE_ROW_ID)
                .orElseThrow(() -> new IllegalStateException("Thiếu dòng cấu hình đơn giá (id = 1)"));
    }

    private BillingSettingsResponse toResponse(BillingSettings settings) {
        List<FeeItem> fees = fixedFeeRepository.findAllByOrderByPositionAsc().stream()
                .map(fee -> new FeeItem(fee.getName(), fee.getAmount()))
                .toList();
        return new BillingSettingsResponse(settings.getElectricityPrice(), settings.getWaterPrice(), fees);
    }
}

package com.example.rentalroom.contract;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.rentalroom.common.BusinessException;
import com.example.rentalroom.common.GlobalExceptionHandler;
import com.example.rentalroom.contract.dto.AddMemberRequest;
import com.example.rentalroom.contract.dto.ContractResponse;
import com.example.rentalroom.contract.dto.CreateContractRequest;
import com.example.rentalroom.contract.dto.DepositRefundRequest;
import com.example.rentalroom.contract.dto.EndContractRequest;
import com.example.rentalroom.contract.dto.LivingTenantResponse;
import com.example.rentalroom.contract.dto.MoveOutRequest;
import com.example.rentalroom.contract.dto.OccupantResponse;
import com.example.rentalroom.contract.dto.TransferRequest;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(ContractController.class)
@Import(GlobalExceptionHandler.class)
class ContractControllerTest {

    @Autowired
    MockMvc mockMvc;

    @MockitoBean
    ContractService contractService;

    private ContractResponse sampleResponse(ContractStatus status) {
        return new ContractResponse(10L, 1L, "P101", 2L, "Nguyễn Văn A", LocalDate.of(2026, 12, 1), null,
                2_500_000, 1_000_000, 120, 45, status, null, List.of(new OccupantResponse(3L, "TRẦN THỊ B")),
                List.of(), null, null, null, null, null);
    }

    @Test
    void livingReturnsTenantsWithRoomCode() throws Exception {
        when(contractService.living()).thenReturn(List.of(new LivingTenantResponse(1L, "P101")));

        mockMvc.perform(get("/api/contracts/living"))
                .andExpect(status().isOk())
                .andExpect(content().json("[{\"tenantId\":1,\"roomCode\":\"P101\"}]", JsonCompareMode.STRICT));
    }

    @Test
    void createReturns201() throws Exception {
        when(contractService.create(any(CreateContractRequest.class))).thenReturn(sampleResponse(ContractStatus.ACTIVE));

        mockMvc.perform(post("/api/contracts")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"roomId\":1,\"tenantId\":2,\"startDate\":\"2026-12-01\","
                                + "\"deposit\":1000000,\"startElectricity\":120,\"startWater\":45}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.roomCode").value("P101"))
                .andExpect(jsonPath("$.status").value("ACTIVE"))
                .andExpect(jsonPath("$.occupants[0].fullName").value("TRẦN THỊ B"));
    }

    @Test
    void rejectsMissingRoom() throws Exception {
        mockMvc.perform(post("/api/contracts")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tenantId\":2,\"startDate\":\"2026-12-01\","
                                + "\"deposit\":0,\"startElectricity\":0,\"startWater\":0}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Chưa chọn phòng"));
    }

    @Test
    void rejectsNegativeDeposit() throws Exception {
        mockMvc.perform(post("/api/contracts")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"roomId\":1,\"tenantId\":2,\"startDate\":\"2026-12-01\","
                                + "\"deposit\":-1,\"startElectricity\":0,\"startWater\":0}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Tiền cọc không được âm"));
    }

    @Test
    void rejectsTooLargeReading() throws Exception {
        mockMvc.perform(post("/api/contracts")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"roomId\":1,\"tenantId\":2,\"startDate\":\"2026-12-01\","
                                + "\"deposit\":0,\"startElectricity\":10000000,\"startWater\":0}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Chỉ số điện vượt quá giới hạn"));
    }

    @Test
    void endRequiresEndDate() throws Exception {
        mockMvc.perform(post("/api/contracts/10/end")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Chưa nhập ngày kết thúc"));
    }

    @Test
    void endMissingContractReturns404() throws Exception {
        when(contractService.end(eq(99L), any(EndContractRequest.class)))
                .thenThrow(BusinessException.notFound("Không tìm thấy hợp đồng"));

        mockMvc.perform(post("/api/contracts/99/end")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"endDate\":\"2026-12-31\"}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Không tìm thấy hợp đồng"));
    }

    @Test
    void listPassesStatusFilter() throws Exception {
        when(contractService.findAll(ContractStatus.ACTIVE)).thenReturn(List.of(sampleResponse(ContractStatus.ACTIVE)));

        mockMvc.perform(get("/api/contracts").param("status", "ACTIVE"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(10));
        verify(contractService).findAll(ContractStatus.ACTIVE);
    }

    @Test
    void listWithoutStatusPassesNull() throws Exception {
        when(contractService.findAll(null)).thenReturn(List.of());

        mockMvc.perform(get("/api/contracts"))
                .andExpect(status().isOk());
        verify(contractService).findAll(null);
    }

    @Test
    void rejectsTooManyOccupants() throws Exception {
        mockMvc.perform(post("/api/contracts")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"roomId\":1,\"tenantId\":2,\"startDate\":\"2026-12-01\","
                                + "\"deposit\":0,\"startElectricity\":0,\"startWater\":0,"
                                + "\"occupantIds\":[3,4,5,6,7,8,9,10,11,12,13]}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Tối đa 10 người ở cùng"));
    }

    @Test
    void addMemberReturns200() throws Exception {
        when(contractService.addMember(eq(10L), any(AddMemberRequest.class)))
                .thenReturn(sampleResponse(ContractStatus.ACTIVE));

        mockMvc.perform(post("/api/contracts/10/members")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tenantId\":3,\"moveInDate\":\"2026-12-01\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(10));
        verify(contractService).addMember(10L, new AddMemberRequest(3L, LocalDate.of(2026, 12, 1)));
    }

    @Test
    void addMemberRequiresTenantAndDate() throws Exception {
        mockMvc.perform(post("/api/contracts/10/members")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"moveInDate\":\"2026-12-01\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Chưa chọn người"));
        mockMvc.perform(post("/api/contracts/10/members")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tenantId\":3}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Chưa nhập ngày vào"));
    }

    @Test
    void moveOutReturns200() throws Exception {
        when(contractService.moveOut(eq(10L), eq(5L), any(MoveOutRequest.class)))
                .thenReturn(sampleResponse(ContractStatus.ACTIVE));

        mockMvc.perform(post("/api/contracts/10/members/5/move-out")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"moveOutDate\":\"2026-12-05\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(10));
        verify(contractService).moveOut(10L, 5L, new MoveOutRequest(LocalDate.of(2026, 12, 5)));
    }

    @Test
    void moveOutRequiresDate() throws Exception {
        mockMvc.perform(post("/api/contracts/10/members/5/move-out")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Chưa nhập ngày dọn đi"));
    }

    @Test
    void transferReturns200() throws Exception {
        when(contractService.transfer(eq(10L), any(TransferRequest.class)))
                .thenReturn(sampleResponse(ContractStatus.ACTIVE));

        mockMvc.perform(post("/api/contracts/10/transfer")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"memberId\":5,\"date\":\"2026-12-05\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(10));
        verify(contractService).transfer(10L, new TransferRequest(5L, LocalDate.of(2026, 12, 5)));
    }

    @Test
    void transferRequiresMemberAndDate() throws Exception {
        mockMvc.perform(post("/api/contracts/10/transfer")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"date\":\"2026-12-05\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Chưa chọn người nhận hợp đồng"));
        mockMvc.perform(post("/api/contracts/10/transfer")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"memberId\":5}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Chưa nhập ngày chuyển giao"));
    }

    @Test
    void undoReturns200() throws Exception {
        when(contractService.undo(10L)).thenReturn(sampleResponse(ContractStatus.ACTIVE));

        mockMvc.perform(post("/api/contracts/10/undo"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(10));
    }

    @Test
    void undoWithNothingToUndoReturns409() throws Exception {
        when(contractService.undo(10L)).thenThrow(BusinessException.conflict("Không có thay đổi nào để hoàn tác"));

        mockMvc.perform(post("/api/contracts/10/undo"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("Không có thay đổi nào để hoàn tác"));
    }

    @Test
    void depositRefundReturns200() throws Exception {
        when(contractService.markDepositRefunded(eq(10L), any(DepositRefundRequest.class)))
                .thenReturn(sampleResponse(ContractStatus.ENDED));

        mockMvc.perform(post("/api/contracts/10/deposit-refund")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tenantId\":3,\"date\":\"2026-12-05\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(10));
        verify(contractService).markDepositRefunded(10L, new DepositRefundRequest(3L, LocalDate.of(2026, 12, 5)));
    }

    @Test
    void depositRefundRequiresTenantAndDate() throws Exception {
        mockMvc.perform(post("/api/contracts/10/deposit-refund")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"date\":\"2026-12-05\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Chưa chọn người nhận cọc"));
        mockMvc.perform(post("/api/contracts/10/deposit-refund")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tenantId\":3}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Chưa nhập ngày trả cọc"));
    }

    @Test
    void depositRefundOnActiveContractReturns409() throws Exception {
        when(contractService.markDepositRefunded(eq(10L), any(DepositRefundRequest.class)))
                .thenThrow(BusinessException.conflict("Hợp đồng chưa kết thúc"));

        mockMvc.perform(post("/api/contracts/10/deposit-refund")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tenantId\":3,\"date\":\"2026-12-05\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("Hợp đồng chưa kết thúc"));
    }

    @Test
    void clearDepositRefundReturns200() throws Exception {
        when(contractService.clearDepositRefund(10L)).thenReturn(sampleResponse(ContractStatus.ENDED));

        mockMvc.perform(delete("/api/contracts/10/deposit-refund"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(10));
        verify(contractService).clearDepositRefund(10L);
    }
}

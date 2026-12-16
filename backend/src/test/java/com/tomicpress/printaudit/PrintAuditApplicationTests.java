package com.tomicpress.printaudit;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.hamcrest.Matchers.greaterThan;
import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class PrintAuditApplicationTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    private String loginAndGetToken(String username, String password) throws Exception {
        String body = String.format("{\"username\":\"%s\",\"password\":\"%s\"}", username, password);
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andReturn();
        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        return json.get("token").asText();
    }

    private Long ensureUserCreated(String adminToken, String fullName, String username, String email,
                                   String password, String role, Long departmentId) throws Exception {
        MvcResult listRes = mockMvc.perform(get("/api/org/users")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode users = objectMapper.readTree(listRes.getResponse().getContentAsString());
        for (JsonNode u : users) {
            if (username.equals(u.get("username").asText())) {
                return u.get("id").asLong();
            }
        }

        String payload = String.format(
                "{\"fullName\":\"%s\",\"username\":\"%s\",\"email\":\"%s\",\"password\":\"%s\",\"role\":\"%s\",\"departmentId\":%d,\"monthlyPageQuota\":1200}",
                fullName, username, email, password, role, departmentId);
        MvcResult created = mockMvc.perform(post("/api/org/users")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value(username))
                .andExpect(jsonPath("$.role").value(role))
                .andReturn();
        return objectMapper.readTree(created.getResponse().getContentAsString()).get("id").asLong();
    }

    private Long getFirstDepartmentId(String adminToken) throws Exception {
        MvcResult deptRes = mockMvc.perform(get("/api/org/departments")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode depts = objectMapper.readTree(deptRes.getResponse().getContentAsString());
        return depts.get(0).get("id").asLong();
    }

    @Test
    @Order(1)
    void tc01_healthEndpointAndUnauthenticatedAccessBlocked() throws Exception {
        mockMvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));

        mockMvc.perform(get("/api/printers"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @Order(2)
    void tc02_onlyAdminSeededInitiallyAndOneStepLoginWorks() throws Exception {
        String adminToken = loginAndGetToken("admin", "Admin@2026");

        mockMvc.perform(get("/api/org/users")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].username").value("admin"))
                .andExpect(jsonPath("$[0].role").value("ADMIN"));
    }

    @Test
    @Order(3)
    void tc03_adminProvisionsStaffUsersAndRbacMatrixIsEnforced() throws Exception {
        String adminToken = loginAndGetToken("admin", "Admin@2026");
        Long deptId = getFirstDepartmentId(adminToken);

        ensureUserCreated(adminToken, "Alice User", "tc_user", "tc_user@printaudit.local", "Print@2026", "USER", deptId);
        ensureUserCreated(adminToken, "Bob IT", "tc_it", "tc_it@printaudit.local", "Print@2026", "IT_ADMIN", deptId);
        ensureUserCreated(adminToken, "Carol Auditor", "tc_auditor", "tc_auditor@printaudit.local", "Print@2026", "AUDITOR", deptId);

        String userToken = loginAndGetToken("tc_user", "Print@2026");
        mockMvc.perform(get("/api/security/logs").header("Authorization", "Bearer " + userToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/org/users")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"X\",\"username\":\"x\",\"email\":\"x@a.com\",\"password\":\"Print@2026\",\"role\":\"USER\",\"departmentId\":1}"))
                .andExpect(status().isForbidden());

        String itToken = loginAndGetToken("tc_it", "Print@2026");
        mockMvc.perform(get("/api/printers/alerts").header("Authorization", "Bearer " + itToken))
                .andExpect(status().isOk());

        String auditorToken = loginAndGetToken("tc_auditor", "Print@2026");
        mockMvc.perform(get("/api/audits").header("Authorization", "Bearer " + auditorToken))
                .andExpect(status().isOk());
    }

    @Test
    @Order(4)
    void tc04_printJobSubmissionCostEstimationAndQueueLifecycle() throws Exception {
        String adminToken = loginAndGetToken("admin", "Admin@2026");
        Long deptId = getFirstDepartmentId(adminToken);
        ensureUserCreated(adminToken, "Alice User", "tc_user", "tc_user@printaudit.local", "Print@2026", "USER", deptId);

        String userToken = loginAndGetToken("tc_user", "Print@2026");
        MvcResult submitRes = mockMvc.perform(post("/api/jobs")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"printerId\":1,\"documentName\":\"Quarterly_Summary.pdf\",\"pages\":10,\"copies\":2,\"colorMode\":\"BW\",\"duplex\":true,\"priority\":\"HIGH\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("QUEUED"))
                .andExpect(jsonPath("$.estimatedCost").value(greaterThan(0)))
                .andReturn();

        Long jobId = objectMapper.readTree(submitRes.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(post("/api/jobs/" + jobId + "/pause")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PAUSED"));

        mockMvc.perform(post("/api/jobs/" + jobId + "/resume")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("QUEUED"));
    }

    @Test
    @Order(5)
    void tc05_virtualPrinterStateTestPrintAndHardwareFaultControl() throws Exception {
        String adminToken = loginAndGetToken("admin", "Admin@2026");

        mockMvc.perform(get("/api/virtual-printer/state")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.printer.ipAddress").value("127.0.0.1"));

        mockMvc.perform(post("/api/virtual-printer/test-print")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"documentName\":\"JUnit_Virtual_Sheet.pdf\",\"pages\":6,\"copies\":1,\"colorMode\":\"COLOR\",\"duplex\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.documentName").value("JUnit_Virtual_Sheet.pdf"));

        mockMvc.perform(post("/api/virtual-printer/control")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"action\":\"PAPER_JAM\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ERROR"))
                .andExpect(jsonPath("$.lastErrorCode").value("ERR_PAPER_JAM_TRAY_2"));

        mockMvc.perform(post("/api/virtual-printer/control")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"action\":\"REFILL_AND_RESTORE\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ONLINE"));
    }

    @Test
    @Order(6)
    void tc06_biSummaryAndPdfExcelExportsWork() throws Exception {
        String adminToken = loginAndGetToken("admin", "Admin@2026");

        mockMvc.perform(get("/api/reports/bi-summary")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.departmentCosts").isArray());

        MvcResult pdfRes = mockMvc.perform(get("/api/reports/export/pdf?type=OPERATIONAL")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.containsString("print-audit-")))
                .andReturn();
        assertTrue(pdfRes.getResponse().getContentAsByteArray().length > 500);

        MvcResult xlsxRes = mockMvc.perform(get("/api/reports/export/excel?type=FINANCIAL")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.containsString(".xlsx")))
                .andReturn();
        assertTrue(xlsxRes.getResponse().getContentAsByteArray().length > 500);
    }

    @Test
    @Order(7)
    void tc07_notificationsSecurityEncryptionAndInvalidCredentialsBlocked() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"admin\",\"password\":\"WrongPassword!\"}"))
                .andExpect(status().isUnauthorized());

        String adminToken = loginAndGetToken("admin", "Admin@2026");

        mockMvc.perform(get("/api/security/encryption-status")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.documentContentEncryption").value("AES-256-GCM (Active)"));

        mockMvc.perform(get("/api/notifications")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items").isArray());

        mockMvc.perform(post("/api/notifications/read-all")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk());
    }
}

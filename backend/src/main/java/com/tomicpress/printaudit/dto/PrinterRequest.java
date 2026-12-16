package com.tomicpress.printaudit.dto;

import com.tomicpress.printaudit.entity.PrinterStatus;
import jakarta.validation.constraints.NotBlank;
import java.math.BigDecimal;

public class PrinterRequest {
    @NotBlank
    private String name;
    @NotBlank
    private String model;
    @NotBlank
    private String ipAddress;
    @NotBlank
    private String location;
    private Long departmentId;
    private Boolean supportsColor = true;
    private Boolean supportsDuplex = true;
    private String snmpCommunity = "public";
    private PrinterStatus status = PrinterStatus.ONLINE;
    private Integer tonerLevelPct = 100;
    private Integer paperLevelPct = 100;
    private BigDecimal costPerBwPage = new BigDecimal("25.00");
    private BigDecimal costPerColorPage = new BigDecimal("100.00");

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getModel() { return model; }
    public void setModel(String model) { this.model = model; }
    public String getIpAddress() { return ipAddress; }
    public void setIpAddress(String ipAddress) { this.ipAddress = ipAddress; }
    public String getLocation() { return location; }
    public void setLocation(String location) { this.location = location; }
    public Long getDepartmentId() { return departmentId; }
    public void setDepartmentId(Long departmentId) { this.departmentId = departmentId; }
    public Boolean getSupportsColor() { return supportsColor; }
    public void setSupportsColor(Boolean supportsColor) { this.supportsColor = supportsColor; }
    public Boolean getSupportsDuplex() { return supportsDuplex; }
    public void setSupportsDuplex(Boolean supportsDuplex) { this.supportsDuplex = supportsDuplex; }
    public String getSnmpCommunity() { return snmpCommunity; }
    public void setSnmpCommunity(String snmpCommunity) { this.snmpCommunity = snmpCommunity; }
    public PrinterStatus getStatus() { return status; }
    public void setStatus(PrinterStatus status) { this.status = status; }
    public Integer getTonerLevelPct() { return tonerLevelPct; }
    public void setTonerLevelPct(Integer tonerLevelPct) { this.tonerLevelPct = tonerLevelPct; }
    public Integer getPaperLevelPct() { return paperLevelPct; }
    public void setPaperLevelPct(Integer paperLevelPct) { this.paperLevelPct = paperLevelPct; }
    public BigDecimal getCostPerBwPage() { return costPerBwPage; }
    public void setCostPerBwPage(BigDecimal costPerBwPage) { this.costPerBwPage = costPerBwPage; }
    public BigDecimal getCostPerColorPage() { return costPerColorPage; }
    public void setCostPerColorPage(BigDecimal costPerColorPage) { this.costPerColorPage = costPerColorPage; }
}

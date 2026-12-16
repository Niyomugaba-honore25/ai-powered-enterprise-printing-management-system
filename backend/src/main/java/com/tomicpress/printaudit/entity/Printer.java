package com.tomicpress.printaudit.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "printers")
public class Printer {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(nullable = false, length = 120)
    private String model;

    @Column(name = "ip_address", nullable = false, unique = true, length = 64)
    private String ipAddress;

    @Column(nullable = false, length = 150)
    private String location;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "department_id")
    private Department department;

    @Column(name = "supports_color", nullable = false)
    private Boolean supportsColor = true;

    @Column(name = "supports_duplex", nullable = false)
    private Boolean supportsDuplex = true;

    @Column(name = "snmp_community", length = 64)
    private String snmpCommunity = "public";

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private PrinterStatus status = PrinterStatus.ONLINE;

    @Column(name = "toner_level_pct", nullable = false)
    private Integer tonerLevelPct = 100;

    @Column(name = "paper_level_pct", nullable = false)
    private Integer paperLevelPct = 100;

    @Column(name = "total_page_counter", nullable = false)
    private Long totalPageCounter = 0L;

    @Column(name = "cost_per_bw_page", nullable = false, precision = 10, scale = 2)
    private BigDecimal costPerBwPage = new BigDecimal("25.00");

    @Column(name = "cost_per_color_page", nullable = false, precision = 10, scale = 2)
    private BigDecimal costPerColorPage = new BigDecimal("100.00");

    @Column(name = "last_error_code", length = 100)
    private String lastErrorCode;

    @Column(name = "last_polled_at")
    private LocalDateTime lastPolledAt = LocalDateTime.now();

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getModel() { return model; }
    public void setModel(String model) { this.model = model; }
    public String getIpAddress() { return ipAddress; }
    public void setIpAddress(String ipAddress) { this.ipAddress = ipAddress; }
    public String getLocation() { return location; }
    public void setLocation(String location) { this.location = location; }
    public Department getDepartment() { return department; }
    public void setDepartment(Department department) { this.department = department; }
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
    public Long getTotalPageCounter() { return totalPageCounter; }
    public void setTotalPageCounter(Long totalPageCounter) { this.totalPageCounter = totalPageCounter; }
    public BigDecimal getCostPerBwPage() { return costPerBwPage; }
    public void setCostPerBwPage(BigDecimal costPerBwPage) { this.costPerBwPage = costPerBwPage; }
    public BigDecimal getCostPerColorPage() { return costPerColorPage; }
    public void setCostPerColorPage(BigDecimal costPerColorPage) { this.costPerColorPage = costPerColorPage; }
    public String getLastErrorCode() { return lastErrorCode; }
    public void setLastErrorCode(String lastErrorCode) { this.lastErrorCode = lastErrorCode; }
    public LocalDateTime getLastPolledAt() { return lastPolledAt; }
    public void setLastPolledAt(LocalDateTime lastPolledAt) { this.lastPolledAt = lastPolledAt; }
}

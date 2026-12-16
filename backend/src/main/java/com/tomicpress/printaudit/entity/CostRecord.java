package com.tomicpress.printaudit.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "cost_records")
public class CostRecord {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "print_job_id", nullable = false, unique = true)
    private PrintJob printJob;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "department_id")
    private Department department;

    @Column(name = "paper_sheets_used", nullable = false)
    private Integer paperSheetsUsed;

    @Column(name = "estimated_toner_ml", nullable = false, precision = 10, scale = 3)
    private BigDecimal estimatedTonerMl;

    @Column(name = "total_cost", nullable = false, precision = 12, scale = 2)
    private BigDecimal totalCost;

    @Column(name = "recorded_at", nullable = false)
    private LocalDateTime recordedAt = LocalDateTime.now();

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public PrintJob getPrintJob() { return printJob; }
    public void setPrintJob(PrintJob printJob) { this.printJob = printJob; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public Department getDepartment() { return department; }
    public void setDepartment(Department department) { this.department = department; }
    public Integer getPaperSheetsUsed() { return paperSheetsUsed; }
    public void setPaperSheetsUsed(Integer paperSheetsUsed) { this.paperSheetsUsed = paperSheetsUsed; }
    public BigDecimal getEstimatedTonerMl() { return estimatedTonerMl; }
    public void setEstimatedTonerMl(BigDecimal estimatedTonerMl) { this.estimatedTonerMl = estimatedTonerMl; }
    public BigDecimal getTotalCost() { return totalCost; }
    public void setTotalCost(BigDecimal totalCost) { this.totalCost = totalCost; }
    public LocalDateTime getRecordedAt() { return recordedAt; }
    public void setRecordedAt(LocalDateTime recordedAt) { this.recordedAt = recordedAt; }
}

package com.tomicpress.printaudit.dto;

import com.tomicpress.printaudit.entity.AuditCaseStatus;

public class AuditDecisionRequest {
    private AuditCaseStatus status;
    private String note;

    public AuditCaseStatus getStatus() { return status; }
    public void setStatus(AuditCaseStatus status) { this.status = status; }
    public String getNote() { return note; }
    public void setNote(String note) { this.note = note; }
}

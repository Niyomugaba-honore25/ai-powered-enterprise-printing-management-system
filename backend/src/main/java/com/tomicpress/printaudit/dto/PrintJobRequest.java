package com.tomicpress.printaudit.dto;

import com.tomicpress.printaudit.entity.ColorMode;
import com.tomicpress.printaudit.entity.JobPriority;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public class PrintJobRequest {
    @NotNull
    private Long printerId;
    @NotBlank
    private String documentName;
    private String documentType = "PDF";
    private String previewText;
    @NotNull @Min(1)
    private Integer pages;
    @Min(1)
    private Integer copies = 1;
    private ColorMode colorMode = ColorMode.BW;
    private Boolean duplex = true;
    private String paperSize = "A4";
    private JobPriority priority = JobPriority.NORMAL;

    public Long getPrinterId() { return printerId; }
    public void setPrinterId(Long printerId) { this.printerId = printerId; }
    public String getDocumentName() { return documentName; }
    public void setDocumentName(String documentName) { this.documentName = documentName; }
    public String getDocumentType() { return documentType; }
    public void setDocumentType(String documentType) { this.documentType = documentType; }
    public String getPreviewText() { return previewText; }
    public void setPreviewText(String previewText) { this.previewText = previewText; }
    public Integer getPages() { return pages; }
    public void setPages(Integer pages) { this.pages = pages; }
    public Integer getCopies() { return copies; }
    public void setCopies(Integer copies) { this.copies = copies; }
    public ColorMode getColorMode() { return colorMode; }
    public void setColorMode(ColorMode colorMode) { this.colorMode = colorMode; }
    public Boolean getDuplex() { return duplex; }
    public void setDuplex(Boolean duplex) { this.duplex = duplex; }
    public String getPaperSize() { return paperSize; }
    public void setPaperSize(String paperSize) { this.paperSize = paperSize; }
    public JobPriority getPriority() { return priority; }
    public void setPriority(JobPriority priority) { this.priority = priority; }
}

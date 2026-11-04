package com.vetora.dto;

import com.vetora.entity.PetReport;
import java.time.LocalDate;
import java.time.LocalDateTime;

// Metadata only — the file bytes are never included in list responses.
public class PetReportResponseDTO {
    private final Long id;
    private final Long petId;
    private final String category;
    private final String title;
    private final String notes;
    private final LocalDate reportDate;
    private final String fileName;
    private final String contentType;
    private final Long fileSize;
    private final String doctorName;
    private final LocalDateTime createdAt;

    // Used by the JPQL constructor expression in PetReportRepository
    public PetReportResponseDTO(Long id, Long petId, PetReport.Category category, String title,
                                String notes, LocalDate reportDate, String fileName,
                                String contentType, Long fileSize, String doctorName,
                                LocalDateTime createdAt) {
        this.id = id;
        this.petId = petId;
        this.category = category.name();
        this.title = title;
        this.notes = notes;
        this.reportDate = reportDate;
        this.fileName = fileName;
        this.contentType = contentType;
        this.fileSize = fileSize;
        this.doctorName = doctorName;
        this.createdAt = createdAt;
    }

    public Long getId() { return id; }
    public Long getPetId() { return petId; }
    public String getCategory() { return category; }
    public String getTitle() { return title; }
    public String getNotes() { return notes; }
    public LocalDate getReportDate() { return reportDate; }
    public String getFileName() { return fileName; }
    public String getContentType() { return contentType; }
    public Long getFileSize() { return fileSize; }
    public String getDoctorName() { return doctorName; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}



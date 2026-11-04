package com.vetora.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

public class CompleteVisitRequestDTO {

    @NotBlank(message = "Diagnosis is required")
    @Size(max = 255, message = "Diagnosis is too long (max 255 characters)")
    private String diagnosis;

    private String treatment;
    private String notes;

    @Valid
    private List<PrescriptionItem> prescriptions = new ArrayList<>();

    // Optional follow-up: a reminder is sent to the owner on this date (09:00)
    private LocalDate followUpDate;
    private String followUpMessage;

    public static class PrescriptionItem {
        @NotBlank(message = "Medication name is required") private String medicationName;
        @NotBlank(message = "Dosage is required") private String dosage;
        @NotBlank(message = "Frequency is required") private String frequency;
        @NotBlank(message = "Duration is required") private String duration;
        private String instructions;

        public String getMedicationName() { return medicationName; }
        public void setMedicationName(String v) { this.medicationName = v; }
        public String getDosage() { return dosage; }
        public void setDosage(String v) { this.dosage = v; }
        public String getFrequency() { return frequency; }
        public void setFrequency(String v) { this.frequency = v; }
        public String getDuration() { return duration; }
        public void setDuration(String v) { this.duration = v; }
        public String getInstructions() { return instructions; }
        public void setInstructions(String v) { this.instructions = v; }
    }

    public String getDiagnosis() { return diagnosis; }
    public void setDiagnosis(String diagnosis) { this.diagnosis = diagnosis; }
    public String getTreatment() { return treatment; }
    public void setTreatment(String treatment) { this.treatment = treatment; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public List<PrescriptionItem> getPrescriptions() { return prescriptions; }
    public void setPrescriptions(List<PrescriptionItem> prescriptions) { this.prescriptions = prescriptions; }
    public LocalDate getFollowUpDate() { return followUpDate; }
    public void setFollowUpDate(LocalDate followUpDate) { this.followUpDate = followUpDate; }
    public String getFollowUpMessage() { return followUpMessage; }
    public void setFollowUpMessage(String followUpMessage) { this.followUpMessage = followUpMessage; }
}


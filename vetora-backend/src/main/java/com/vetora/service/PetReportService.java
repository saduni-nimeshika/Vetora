package com.vetora.service;

import com.vetora.dto.PetReportResponseDTO;
import com.vetora.entity.Pet;
import com.vetora.entity.PetReport;
import com.vetora.entity.User;
import com.vetora.repository.PetReportRepository;
import com.vetora.repository.PetRepository;
import com.vetora.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;

@Service
public class PetReportService {

    private static final long MAX_BYTES = 10L * 1024 * 1024;
    private static final Set<String> ALLOWED_TYPES = Set.of(
            "application/pdf", "image/jpeg", "image/png", "image/webp");

    private final PetReportRepository reportRepository;
    private final PetRepository petRepository;
    private final UserRepository userRepository;

    public PetReportService(PetReportRepository reportRepository, PetRepository petRepository,
                            UserRepository userRepository) {
        this.reportRepository = reportRepository;
        this.petRepository = petRepository;
        this.userRepository = userRepository;
    }

    // ---------- Doctor ----------

    @Transactional
    public PetReportResponseDTO upload(Long petId, String category, String title, String notes,
                                       LocalDate reportDate, MultipartFile file, String doctorEmail) throws IOException {
        User doctor = userRepository.findByEmail(doctorEmail)
                .orElseThrow(() -> new RuntimeException("Doctor not found"));
        Pet pet = petRepository.findById(petId)
                .orElseThrow(() -> new RuntimeException("Pet not found"));

        if (title == null || title.isBlank()) throw new RuntimeException("Report title is required");
        if (file == null || file.isEmpty()) throw new RuntimeException("Please choose a file to upload");
        if (file.getSize() > MAX_BYTES) throw new RuntimeException("File is too large (max 10 MB)");
        String type = file.getContentType();
        if (type == null || !ALLOWED_TYPES.contains(type)) {
            throw new RuntimeException("Only PDF, JPG, PNG or WEBP files are allowed");
        }

        PetReport.Category cat;
        try {
            cat = PetReport.Category.valueOf(category);
        } catch (Exception e) {
            throw new RuntimeException("Invalid report category");
        }

        PetReport report = new PetReport();
        report.setPet(pet);
        report.setDoctor(doctor);
        report.setCategory(cat);
        report.setTitle(title.trim());
        report.setNotes(notes == null || notes.isBlank() ? null : notes.trim());
        report.setReportDate(reportDate != null ? reportDate : LocalDate.now());
        report.setFileName(sanitizeName(file.getOriginalFilename()));
        report.setContentType(type);
        report.setFileSize(file.getSize());
        report.setFileData(file.getBytes());

        PetReport saved = reportRepository.save(report);
        return new PetReportResponseDTO(saved.getId(), pet.getId(), saved.getCategory(), saved.getTitle(),
                saved.getNotes(), saved.getReportDate(), saved.getFileName(), saved.getContentType(),
                saved.getFileSize(), doctor.getId(), doctor.getName(), saved.getCreatedAt());
    }

    public List<PetReportResponseDTO> listForDoctor(Long petId) {
        petRepository.findById(petId).orElseThrow(() -> new RuntimeException("Pet not found"));
        return reportRepository.findSummariesByPetId(petId);
    }

    @Transactional
    public void delete(Long reportId, String doctorEmail) {
        User doctor = userRepository.findByEmail(doctorEmail)
                .orElseThrow(() -> new RuntimeException("Doctor not found"));
        PetReport report = reportRepository.findById(reportId)
                .orElseThrow(() -> new RuntimeException("Report not found"));
        if (!report.getDoctor().getId().equals(doctor.getId())) {
            throw new RuntimeException("You can only delete reports you uploaded");
        }
        reportRepository.delete(report);
    }

    public PetReport getForDoctor(Long reportId) {
        return reportRepository.findById(reportId)
                .orElseThrow(() -> new RuntimeException("Report not found"));
    }

    // ---------- Owner ----------

    public List<PetReportResponseDTO> listForOwner(Long petId, String ownerEmail) {
        User owner = userRepository.findByEmail(ownerEmail)
                .orElseThrow(() -> new RuntimeException("User not found"));
        petRepository.findByIdAndOwner(petId, owner)
                .orElseThrow(() -> new RuntimeException("Pet not found or you don't have access"));
        return reportRepository.findSummariesByPetId(petId);
    }

    public PetReport getForOwner(Long reportId, String ownerEmail) {
        User owner = userRepository.findByEmail(ownerEmail)
                .orElseThrow(() -> new RuntimeException("User not found"));
        PetReport report = reportRepository.findById(reportId)
                .orElseThrow(() -> new RuntimeException("Report not found"));
        if (report.getPet().getOwner() == null || !report.getPet().getOwner().getId().equals(owner.getId())) {
            throw new RuntimeException("Report not found or you don't have access");
        }
        return report;
    }

    private String sanitizeName(String name) {
        if (name == null || name.isBlank()) return "report";
        String clean = name.replaceAll("[\\\\/\\r\\n\"]", "_");
        return clean.length() > 150 ? clean.substring(clean.length() - 150) : clean;
    }
}



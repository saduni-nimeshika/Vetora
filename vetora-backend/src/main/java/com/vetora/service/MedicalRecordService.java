package com.vetora.service;

import com.vetora.dto.MedicalRecordRequestDTO;
import com.vetora.dto.MedicalRecordResponseDTO;
import com.vetora.entity.MedicalRecord;
import com.vetora.entity.Pet;
import com.vetora.entity.User;
import com.vetora.repository.MedicalRecordRepository;
import com.vetora.repository.PetRepository;
import com.vetora.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class MedicalRecordService {

    private static final Logger logger = LoggerFactory.getLogger(MedicalRecordService.class);
    private final MedicalRecordRepository medicalRecordRepository;
    private final PetRepository petRepository;
    private final UserRepository userRepository;
    private final RecordHistoryService recordHistoryService;

    public MedicalRecordService(MedicalRecordRepository medicalRecordRepository,
                                PetRepository petRepository,
                                UserRepository userRepository,
                                RecordHistoryService recordHistoryService) {
        this.medicalRecordRepository = medicalRecordRepository;
        this.petRepository = petRepository;
        this.userRepository = userRepository;
        this.recordHistoryService = recordHistoryService;
    }

    // ✅ FR-33: Create medical record
    @Transactional
    public MedicalRecordResponseDTO createMedicalRecord(MedicalRecordRequestDTO request, String doctorEmail) {
        User doctor = userRepository.findByEmail(doctorEmail)
                .orElseThrow(() -> new RuntimeException("Doctor not found"));

        Pet pet = petRepository.findById(request.getPetId())
                .orElseThrow(() -> new RuntimeException("Pet not found"));

        MedicalRecord record = new MedicalRecord();
        record.setPet(pet);
        record.setDoctor(doctor);
        record.setDiagnosis(request.getDiagnosis());
        record.setTreatment(request.getTreatment());
        record.setNotes(request.getNotes());
        record.setRecordDate(request.getRecordDate() != null ? request.getRecordDate() : LocalDateTime.now());

        MedicalRecord savedRecord = medicalRecordRepository.save(record);
        logger.info("✅ Medical record created for pet: {} by doctor: {}", pet.getName(), doctorEmail);

        return convertToResponseDTO(savedRecord);
    }

    // ✅ FR-34: Update medical record
    @Transactional
    public MedicalRecordResponseDTO updateMedicalRecord(Long recordId, MedicalRecordRequestDTO request, String doctorEmail) {
        User doctor = userRepository.findByEmail(doctorEmail)
                .orElseThrow(() -> new RuntimeException("Doctor not found"));

        MedicalRecord record = medicalRecordRepository.findById(recordId)
                .orElseThrow(() -> new RuntimeException("Medical record not found"));

        // Check if this doctor created this record
        if (!record.getIsActive()) {
            throw new RuntimeException("Medical record not found");
        }

        if (!record.getDoctor().getId().equals(doctor.getId())) {
            throw new RuntimeException("You can only update your own medical records!");
        }

        // Remember what changed (before the new values are applied)
        RecordHistoryService.Changes changes = new RecordHistoryService.Changes()
                .add("Diagnosis", record.getDiagnosis(), request.getDiagnosis())
                .add("Treatment", record.getTreatment(), request.getTreatment())
                .add("Notes", record.getNotes(), request.getNotes());

        record.setDiagnosis(request.getDiagnosis());
        record.setTreatment(request.getTreatment());
        record.setNotes(request.getNotes());

        MedicalRecord updatedRecord = medicalRecordRepository.save(record);
        if (!changes.isEmpty()) {
            recordHistoryService.log(RecordHistoryService.MEDICAL_RECORD, record.getId(),
                    record.getPet().getId(), doctor, "UPDATED", changes);
        }
        logger.info("✅ Medical record updated: {} by doctor: {}", recordId, doctorEmail);

        return convertToResponseDTO(updatedRecord);
    }

    // ✅ FR-37: Get medical records by pet (for Doctor)
    public List<MedicalRecordResponseDTO> getMedicalRecordsByPet(Long petId) {
        List<MedicalRecord> records = medicalRecordRepository.findVisibleByPetId(petId);
        return records.stream()
                .map(this::convertToResponseDTO)
                .collect(Collectors.toList());
    }

    // ✅ Get medical record by ID
    public MedicalRecordResponseDTO getMedicalRecordById(Long recordId) {
        MedicalRecord record = medicalRecordRepository.findById(recordId)
                .orElseThrow(() -> new RuntimeException("Medical record not found"));
        if (!record.getIsActive()) {
            throw new RuntimeException("Medical record not found");
        }
        return convertToResponseDTO(record);
    }

    // ✅ Get all medical records by doctor
    public List<MedicalRecordResponseDTO> getMedicalRecordsByDoctor(String doctorEmail) {
        User doctor = userRepository.findByEmail(doctorEmail)
                .orElseThrow(() -> new RuntimeException("Doctor not found"));

        List<MedicalRecord> records = medicalRecordRepository.findVisibleByDoctorId(doctor.getId());
        return records.stream()
                .map(this::convertToResponseDTO)
                .collect(Collectors.toList());
    }

    // ✅ FR-37: Get medical records by pet (for Pet Owner)
    public List<MedicalRecordResponseDTO> getMedicalRecordsByPetForOwner(Long petId, String ownerEmail) {
        User owner = userRepository.findByEmail(ownerEmail)
                .orElseThrow(() -> new RuntimeException("User not found"));

        Pet pet = petRepository.findById(petId)
                .orElseThrow(() -> new RuntimeException("Pet not found"));

        // Check if pet belongs to this owner
        if (!pet.getOwner().getId().equals(owner.getId())) {
            throw new RuntimeException("You don't have access to this pet's medical records!");
        }

        List<MedicalRecord> records = medicalRecordRepository.findVisibleByPetId(petId);
        return records.stream()
                .map(this::convertToResponseDTO)
                .collect(Collectors.toList());
    }

    // ✅ Get medical records by pet (active only)
    public List<MedicalRecordResponseDTO> getActiveMedicalRecordsByPet(Long petId) {
        List<MedicalRecord> records = medicalRecordRepository.findVisibleByActivePetId(petId);
        return records.stream()
                .map(this::convertToResponseDTO)
                .collect(Collectors.toList());
    }

    // ✅ Delete medical record (Only doctor who created it or admin)
    @Transactional
    public void deleteMedicalRecord(Long recordId, String email, boolean isAdmin) {
        MedicalRecord record = medicalRecordRepository.findById(recordId)
                .orElseThrow(() -> new RuntimeException("Medical record not found"));

        if (!isAdmin) {
            User doctor = userRepository.findByEmail(email)
                    .orElseThrow(() -> new RuntimeException("User not found"));

            if (!record.getDoctor().getId().equals(doctor.getId())) {
                throw new RuntimeException("You can only delete your own medical records!");
            }
        }

        // Soft delete: keep the row, just hide it
        record.setIsActive(false);
        medicalRecordRepository.save(record);
        recordHistoryService.log(RecordHistoryService.MEDICAL_RECORD, record.getId(),
                record.getPet().getId(), userRepository.findByEmail(email).orElse(null), "DELETED", null);
        logger.info("✅ Medical record deactivated: {}", recordId);
    }

    // ✅ Deleted medical records of a pet written by this doctor (for the "Deleted" view)
    public List<MedicalRecordResponseDTO> getDeletedMedicalRecordsByPet(Long petId, String doctorEmail) {
        User doctor = userRepository.findByEmail(doctorEmail)
                .orElseThrow(() -> new RuntimeException("Doctor not found"));

        return medicalRecordRepository.findDeletedByPetId(petId).stream()
                .filter(r -> r.getDoctor().getId().equals(doctor.getId()))
                .map(this::convertToResponseDTO)
                .collect(Collectors.toList());
    }

    // ✅ Restore a deleted medical record (only the doctor who wrote it, or an admin)
    @Transactional
    public MedicalRecordResponseDTO restoreMedicalRecord(Long recordId, String email, boolean isAdmin) {
        MedicalRecord record = medicalRecordRepository.findById(recordId)
                .orElseThrow(() -> new RuntimeException("Medical record not found"));

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));

        if (!isAdmin && !record.getDoctor().getId().equals(user.getId())) {
            throw new RuntimeException("You can only restore your own medical records!");
        }

        record.setIsActive(true);
        MedicalRecord restored = medicalRecordRepository.save(record);
        recordHistoryService.log(RecordHistoryService.MEDICAL_RECORD, restored.getId(),
                restored.getPet().getId(), user, "RESTORED", null);
        logger.info("✅ Medical record restored: {}", recordId);
        return convertToResponseDTO(restored);
    }

    // ✅ Convert Entity to Response DTO
    private MedicalRecordResponseDTO convertToResponseDTO(MedicalRecord record) {
        return new MedicalRecordResponseDTO(
                record.getId(),
                record.getPet().getId(),
                record.getPet().getName(),
                record.getPet().getSpecies(),
                record.getDoctor().getId(),
                record.getDoctor().getName(),
                record.getDiagnosis(),
                record.getTreatment(),
                record.getNotes(),
                record.getRecordDate(),
                record.getCreatedAt(),
                record.getUpdatedAt(),
                record.getAppointment() != null ? record.getAppointment().getId() : null
        );
    }
}


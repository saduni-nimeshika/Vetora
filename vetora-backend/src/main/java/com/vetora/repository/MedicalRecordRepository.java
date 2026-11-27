package com.vetora.repository;

import com.vetora.entity.MedicalRecord;
import com.vetora.entity.Pet;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface MedicalRecordRepository extends JpaRepository<MedicalRecord, Long> {

    // Find all medical records for a pet (ordered by date - newest first)
    List<MedicalRecord> findByPetOrderByRecordDateDesc(Pet pet);

    // Find all medical records for a pet by pet ID
    List<MedicalRecord> findByPetIdOrderByRecordDateDesc(Long petId);

    // Find all medical records by doctor
    List<MedicalRecord> findByDoctorIdOrderByRecordDateDesc(Long doctorId);

    // Find all medical records for a pet (active only)
    List<MedicalRecord> findByPetIdAndPetIsActiveTrueOrderByRecordDateDesc(Long petId);

    // Soft-delete aware lookups (a NULL flag counts as active, for rows created before the column existed)
    @Query("SELECT m FROM MedicalRecord m WHERE m.pet.id = :petId AND (m.isActive = true OR m.isActive IS NULL) ORDER BY m.recordDate DESC")
    List<MedicalRecord> findVisibleByPetId(@Param("petId") Long petId);

    @Query("SELECT m FROM MedicalRecord m WHERE m.pet.id = :petId AND m.isActive = false ORDER BY m.recordDate DESC")
    List<MedicalRecord> findDeletedByPetId(@Param("petId") Long petId);

    @Query("SELECT m FROM MedicalRecord m WHERE m.doctor.id = :doctorId AND (m.isActive = true OR m.isActive IS NULL) ORDER BY m.recordDate DESC")
    List<MedicalRecord> findVisibleByDoctorId(@Param("doctorId") Long doctorId);

    @Query("SELECT m FROM MedicalRecord m WHERE m.pet.id = :petId AND m.pet.isActive = true AND (m.isActive = true OR m.isActive IS NULL) ORDER BY m.recordDate DESC")
    List<MedicalRecord> findVisibleByActivePetId(@Param("petId") Long petId);
}

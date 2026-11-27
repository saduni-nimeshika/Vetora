package com.vetora.repository;

import com.vetora.dto.PetReportResponseDTO;
import com.vetora.entity.PetReport;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface PetReportRepository extends JpaRepository<PetReport, Long> {

    // Constructor expression => the LONGBLOB column is not loaded for list views
    @Query("select new com.vetora.dto.PetReportResponseDTO(r.id, r.pet.id, r.category, r.title, r.notes, " +
            "r.reportDate, r.fileName, r.contentType, r.fileSize, d.id, d.name, r.createdAt) " +
            "from PetReport r join r.doctor d where r.pet.id = :petId " +
            "order by r.reportDate desc, r.id desc")
    List<PetReportResponseDTO> findSummariesByPetId(@Param("petId") Long petId);
}



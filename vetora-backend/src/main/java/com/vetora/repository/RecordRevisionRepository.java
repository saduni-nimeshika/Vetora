package com.vetora.repository;

import com.vetora.entity.RecordRevision;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface RecordRevisionRepository extends JpaRepository<RecordRevision, Long> {

    // Edit history of one record, newest first
    List<RecordRevision> findByRecordTypeAndRecordIdOrderByEditedAtDescIdDesc(String recordType, Long recordId);
}

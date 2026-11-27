package com.vetora.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

/**
 * One entry in the edit history of a medical record or prescription.
 * "changes" is a JSON array of {field, from, to} objects (empty for a delete).
 */
@Entity
@Table(name = "record_revisions")
public class RecordRevision {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // MEDICAL_RECORD or PRESCRIPTION
    @Column(name = "record_type", nullable = false, length = 30)
    private String recordType;

    @Column(name = "record_id", nullable = false)
    private Long recordId;

    @Column(name = "pet_id")
    private Long petId;

    @Column(name = "editor_id")
    private Long editorId;

    @Column(name = "editor_name")
    private String editorName;

    // UPDATED or DELETED
    @Column(nullable = false, length = 20)
    private String action;

    @Column(columnDefinition = "TEXT")
    private String changes;

    @Column(name = "edited_at", nullable = false)
    private LocalDateTime editedAt;

    @PrePersist
    protected void onCreate() {
        if (this.editedAt == null) {
            this.editedAt = LocalDateTime.now();
        }
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getRecordType() { return recordType; }
    public void setRecordType(String recordType) { this.recordType = recordType; }

    public Long getRecordId() { return recordId; }
    public void setRecordId(Long recordId) { this.recordId = recordId; }

    public Long getPetId() { return petId; }
    public void setPetId(Long petId) { this.petId = petId; }

    public Long getEditorId() { return editorId; }
    public void setEditorId(Long editorId) { this.editorId = editorId; }

    public String getEditorName() { return editorName; }
    public void setEditorName(String editorName) { this.editorName = editorName; }

    public String getAction() { return action; }
    public void setAction(String action) { this.action = action; }

    public String getChanges() { return changes; }
    public void setChanges(String changes) { this.changes = changes; }

    public LocalDateTime getEditedAt() { return editedAt; }
    public void setEditedAt(LocalDateTime editedAt) { this.editedAt = editedAt; }
}
package com.vetora.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.vetora.entity.Pet;
import com.vetora.entity.RecordRevision;
import com.vetora.entity.User;
import com.vetora.repository.PetRepository;
import com.vetora.repository.RecordRevisionRepository;
import com.vetora.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * Keeps an audit trail of edits / deletions of medical records and prescriptions.
 */
@Service
public class RecordHistoryService {

    public static final String MEDICAL_RECORD = "MEDICAL_RECORD";
    public static final String PRESCRIPTION = "PRESCRIPTION";

    private static final Logger logger = LoggerFactory.getLogger(RecordHistoryService.class);
    private static final ObjectMapper MAPPER = new ObjectMapper();

    private final RecordRevisionRepository revisionRepository;
    private final PetRepository petRepository;
    private final UserRepository userRepository;

    public RecordHistoryService(RecordRevisionRepository revisionRepository,
                                PetRepository petRepository,
                                UserRepository userRepository) {
        this.revisionRepository = revisionRepository;
        this.petRepository = petRepository;
        this.userRepository = userRepository;
    }

    /** Collects only the fields whose value actually changed. */
    public static class Changes {
        private final List<Map<String, String>> items = new ArrayList<>();

        public Changes add(String field, String oldValue, String newValue) {
            String from = oldValue == null ? "" : oldValue.trim();
            String to = newValue == null ? "" : newValue.trim();
            if (!Objects.equals(from, to)) {
                Map<String, String> item = new LinkedHashMap<>();
                item.put("field", field);
                item.put("from", from);
                item.put("to", to);
                items.add(item);
            }
            return this;
        }

        public boolean isEmpty() { return items.isEmpty(); }
        public List<Map<String, String>> getItems() { return items; }
    }

    /** Saves one history entry. A failure here must never block the real edit. */
    public void log(String recordType, Long recordId, Long petId, User editor, String action, Changes changes) {
        try {
            RecordRevision revision = new RecordRevision();
            revision.setRecordType(recordType);
            revision.setRecordId(recordId);
            revision.setPetId(petId);
            if (editor != null) {
                revision.setEditorId(editor.getId());
                revision.setEditorName(editor.getName());
            } else {
                revision.setEditorName("Admin");
            }
            revision.setAction(action);
            revision.setChanges(MAPPER.writeValueAsString(changes == null ? new ArrayList<>() : changes.getItems()));
            revisionRepository.save(revision);
        } catch (Exception e) {
            logger.warn("Could not save record history for {} {}: {}", recordType, recordId, e.getMessage());
        }
    }

    /** History of one record for a doctor (newest first). */
    public List<Map<String, Object>> getHistory(String recordType, Long recordId) {
        List<Map<String, Object>> result = new ArrayList<>();
        for (RecordRevision r : revisionRepository.findByRecordTypeAndRecordIdOrderByEditedAtDescIdDesc(recordType, recordId)) {
            result.add(toMap(r));
        }
        return result;
    }

    /** History of one record for a pet owner - only if the pet is theirs. */
    public List<Map<String, Object>> getHistoryForOwner(String recordType, Long recordId, String ownerEmail) {
        User owner = userRepository.findByEmail(ownerEmail)
                .orElseThrow(() -> new RuntimeException("User not found"));

        List<RecordRevision> revisions = revisionRepository.findByRecordTypeAndRecordIdOrderByEditedAtDescIdDesc(recordType, recordId);
        List<Map<String, Object>> result = new ArrayList<>();
        if (revisions.isEmpty()) {
            return result;
        }

        Pet pet = petRepository.findById(revisions.get(0).getPetId())
                .orElseThrow(() -> new RuntimeException("Pet not found"));
        if (!pet.getOwner().getId().equals(owner.getId())) {
            throw new RuntimeException("You don't have access to this record's history!");
        }

        for (RecordRevision r : revisions) {
            result.add(toMap(r));
        }
        return result;
    }

    private Map<String, Object> toMap(RecordRevision r) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", r.getId());
        m.put("action", r.getAction());
        m.put("editedBy", r.getEditorName());
        m.put("editedAt", r.getEditedAt());
        List<Map<String, String>> changes = new ArrayList<>();
        try {
            if (r.getChanges() != null && !r.getChanges().isBlank()) {
                changes = MAPPER.readValue(r.getChanges(), new TypeReference<List<Map<String, String>>>() {});
            }
        } catch (Exception ignored) {
            // leave empty
        }
        m.put("changes", changes);
        return m;
    }
}

package com.vetora.controller;

import com.vetora.service.RecordHistoryService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1")
public class RecordHistoryController {

    private final RecordHistoryService historyService;

    public RecordHistoryController(RecordHistoryService historyService) {
        this.historyService = historyService;
    }

    private String toRecordType(String type) {
        if ("medical".equalsIgnoreCase(type)) return RecordHistoryService.MEDICAL_RECORD;
        if ("prescription".equalsIgnoreCase(type)) return RecordHistoryService.PRESCRIPTION;
        throw new RuntimeException("Unknown record type");
    }

    // Doctor: edit history of a medical record / prescription
    @GetMapping("/doctor/record-history/{type}/{recordId}")
    public ResponseEntity<?> getHistoryForDoctor(@PathVariable String type, @PathVariable Long recordId) {
        try {
            List<Map<String, Object>> history = historyService.getHistory(toRecordType(type), recordId);
            Map<String, Object> response = new HashMap<>();
            response.put("history", history);
            return ResponseEntity.ok(response);
        } catch (RuntimeException e) {
            return error(e);
        }
    }

    // Pet owner: edit history of a record that belongs to their pet
    @GetMapping("/owner/record-history/{type}/{recordId}")
    public ResponseEntity<?> getHistoryForOwner(@PathVariable String type, @PathVariable Long recordId) {
        try {
            Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
            List<Map<String, Object>> history =
                    historyService.getHistoryForOwner(toRecordType(type), recordId, authentication.getName());
            Map<String, Object> response = new HashMap<>();
            response.put("history", history);
            return ResponseEntity.ok(response);
        } catch (RuntimeException e) {
            return error(e);
        }
    }

    private ResponseEntity<?> error(RuntimeException e) {
        Map<String, String> body = new HashMap<>();
        body.put("error", e.getMessage());
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(body);
    }
}

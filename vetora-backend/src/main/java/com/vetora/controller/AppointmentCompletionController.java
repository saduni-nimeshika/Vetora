package com.vetora.controller;

import com.vetora.dto.AppointmentResponseDTO;
import com.vetora.dto.CompleteVisitRequestDTO;
import com.vetora.service.AppointmentCompletionService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/v1")
public class AppointmentCompletionController {

    private final AppointmentCompletionService completionService;

    public AppointmentCompletionController(AppointmentCompletionService completionService) {
        this.completionService = completionService;
    }

    // Covered by the existing rule /api/v1/doctor/** -> hasRole("DOCTOR")
    @PutMapping("/doctor/appointments/{appointmentId}/complete")
    public ResponseEntity<?> completeVisit(@PathVariable Long appointmentId,
                                           @Valid @RequestBody CompleteVisitRequestDTO request) {
        try {
            String email = SecurityContextHolder.getContext().getAuthentication().getName();
            AppointmentResponseDTO appointment = completionService.complete(appointmentId, email, request);

            Map<String, Object> body = new HashMap<>();
            body.put("appointment", appointment);
            body.put("message", "✅ Visit completed. Medical record saved.");
            return ResponseEntity.ok(body);
        } catch (RuntimeException e) {
            Map<String, String> err = new HashMap<>();
            err.put("error", e.getMessage());
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(err);
        }
    }
}


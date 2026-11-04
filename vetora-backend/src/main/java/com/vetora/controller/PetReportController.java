package com.vetora.controller;

import com.vetora.dto.PetReportResponseDTO;
import com.vetora.entity.PetReport;
import com.vetora.service.PetReportService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.*;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1")
public class PetReportController {

    private final PetReportService reportService;

    public PetReportController(PetReportService reportService) {
        this.reportService = reportService;
    }

    private String currentEmail() {
        return SecurityContextHolder.getContext().getAuthentication().getName();
    }

    private ResponseEntity<Map<String, String>> error(HttpStatus status, String msg) {
        Map<String, String> body = new HashMap<>();
        body.put("error", msg);
        return ResponseEntity.status(status).body(body);
    }

    private ResponseEntity<byte[]> fileResponse(PetReport r) {
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(r.getContentType()))
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename(r.getFileName(), StandardCharsets.UTF_8).build().toString())
                .header("X-Content-Type-Options", "nosniff")
                .body(r.getFileData());
    }

    // ===== DOCTOR =====

    @PostMapping(value = "/doctor/pets/{petId}/reports", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> upload(@PathVariable Long petId,
                                    @RequestParam String category,
                                    @RequestParam String title,
                                    @RequestParam(required = false) String notes,
                                    @RequestParam(required = false)
                                    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate reportDate,
                                    @RequestParam("file") MultipartFile file) {
        try {
            PetReportResponseDTO dto = reportService.upload(petId, category, title, notes, reportDate, file, currentEmail());
            Map<String, Object> body = new HashMap<>();
            body.put("report", dto);
            body.put("message", "✅ Report uploaded successfully!");
            return ResponseEntity.status(HttpStatus.CREATED).body(body);
        } catch (Exception e) {
            return error(HttpStatus.BAD_REQUEST, e.getMessage());
        }
    }

    @GetMapping("/doctor/pets/{petId}/reports")
    public ResponseEntity<?> doctorList(@PathVariable Long petId) {
        try {
            List<PetReportResponseDTO> reports = reportService.listForDoctor(petId);
            Map<String, Object> body = new HashMap<>();
            body.put("reports", reports);
            body.put("count", reports.size());
            return ResponseEntity.ok(body);
        } catch (RuntimeException e) {
            return error(HttpStatus.NOT_FOUND, e.getMessage());
        }
    }

    @GetMapping("/doctor/reports/{reportId}/download")
    public ResponseEntity<?> doctorDownload(@PathVariable Long reportId) {
        try {
            return fileResponse(reportService.getForDoctor(reportId));
        } catch (RuntimeException e) {
            return error(HttpStatus.NOT_FOUND, e.getMessage());
        }
    }

    @DeleteMapping("/doctor/reports/{reportId}")
    public ResponseEntity<?> delete(@PathVariable Long reportId) {
        try {
            reportService.delete(reportId, currentEmail());
            Map<String, String> body = new HashMap<>();
            body.put("message", "✅ Report deleted");
            return ResponseEntity.ok(body);
        } catch (RuntimeException e) {
            return error(HttpStatus.BAD_REQUEST, e.getMessage());
        }
    }

    // ===== PET OWNER =====

    @GetMapping("/owner/pets/{petId}/reports")
    public ResponseEntity<?> ownerList(@PathVariable Long petId) {
        try {
            List<PetReportResponseDTO> reports = reportService.listForOwner(petId, currentEmail());
            Map<String, Object> body = new HashMap<>();
            body.put("reports", reports);
            body.put("count", reports.size());
            return ResponseEntity.ok(body);
        } catch (RuntimeException e) {
            return error(HttpStatus.NOT_FOUND, e.getMessage());
        }
    }

    @GetMapping("/owner/reports/{reportId}/download")
    public ResponseEntity<?> ownerDownload(@PathVariable Long reportId) {
        try {
            return fileResponse(reportService.getForOwner(reportId, currentEmail()));
        } catch (RuntimeException e) {
            return error(HttpStatus.NOT_FOUND, e.getMessage());
        }
    }
}


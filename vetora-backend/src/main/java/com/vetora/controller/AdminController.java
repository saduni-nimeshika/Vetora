package com.vetora.controller;

import com.vetora.entity.Doctor;
import com.vetora.entity.User;
import com.vetora.service.AdminService;
import com.vetora.service.AppointmentService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/v1/admin")
public class AdminController {

    private final AdminService adminService;
    private final AppointmentService appointmentService;

    public AdminController(AdminService adminService, AppointmentService appointmentService) {
        this.adminService = adminService;
        this.appointmentService = appointmentService;
    }

    // Never serialise User/Doctor entities directly — User implements
    // UserDetails, whose getPassword() has no @JsonIgnore, so returning the
    // raw entity (or a Doctor with its nested User) leaks every user's
    // BCrypt hash straight into the JSON response.
    private Map<String, Object> toSafeUserMap(User user) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", user.getId());
        map.put("name", user.getName());
        map.put("email", user.getEmail());
        map.put("phone", user.getPhone());
        map.put("address", user.getAddress());
        map.put("role", user.getRole());
        map.put("isVerified", user.isVerified());
        map.put("enabled", user.getEnabled());
        map.put("suspended", !user.isEnabled());
        map.put("suspensionReason", user.getSuspensionReason());
        map.put("suspendedAt", user.getSuspendedAt());
        map.put("createdAt", user.getCreatedAt());
        return map;
    }

    private Map<String, Object> toSafeDoctorMap(Doctor doctor) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", doctor.getId());
        if (doctor.getUser() != null) {
            map.put("user", toSafeUserMap(doctor.getUser()));
        }
        map.put("specialisation", doctor.getSpecialisation());
        map.put("qualifications", doctor.getQualifications());
        map.put("yearsOfExperience", doctor.getYearsOfExperience());
        map.put("phoneNumber", doctor.getPhoneNumber());
        map.put("clinicName", doctor.getClinicName());
        map.put("clinicAddress", doctor.getClinicAddress());
        map.put("district", doctor.getDistrict());
        map.put("city", doctor.getCity());
        map.put("approved", doctor.isApproved());
        map.put("rejected", doctor.isRejectedFlag());
        map.put("rejectionReason", doctor.getRejectionReason());
        map.put("rejectedAt", doctor.getRejectedAt());
        return map;
    }

    // Only ADMIN can access these endpoints
    @PreAuthorize("hasRole('ADMIN')")
    @PutMapping("/doctors/{doctorId}/approve")
    public ResponseEntity<?> approveDoctor(@PathVariable Long doctorId) {
        try {
            adminService.approveDoctor(doctorId);
            return ResponseEntity.ok("Doctor approved successfully!");
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body("Error approving doctor: " + e.getMessage());
        }
    }

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/doctors/pending")
    public ResponseEntity<List<Map<String, Object>>> getPendingDoctors() {
        List<Doctor> pendingDoctors = adminService.getPendingDoctors();
        List<Map<String, Object>> safe = pendingDoctors.stream()
                .map(this::toSafeDoctorMap)
                .collect(Collectors.toList());
        return ResponseEntity.ok(safe);
    }

    // Reject = keep the registration with a reason (the doctor is e-mailed). It can be undone by approving later.
    @PreAuthorize("hasRole('ADMIN')")
    @PutMapping("/doctors/{doctorId}/reject")
    public ResponseEntity<?> rejectDoctor(@PathVariable Long doctorId,
                                          @RequestParam(required = false) String reason) {
        try {
            adminService.rejectDoctor(doctorId, reason);
            Map<String, Object> response = new LinkedHashMap<>();
            response.put("message", "Registration rejected. The doctor was e-mailed the reason, and you can still approve it later from the Rejected tab.");
            return ResponseEntity.ok(response);
        } catch (RuntimeException e) {
            Map<String, Object> errorResponse = new LinkedHashMap<>();
            errorResponse.put("error", e.getMessage());
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(errorResponse);
        }
    }

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/doctors/rejected")
    public ResponseEntity<List<Map<String, Object>>> getRejectedDoctors() {
        List<Map<String, Object>> safe = adminService.getRejectedDoctors().stream()
                .map(this::toSafeDoctorMap)
                .collect(Collectors.toList());
        return ResponseEntity.ok(safe);
    }

    // Suspend an account: the user cannot log in, and their upcoming appointments are cancelled
    @PreAuthorize("hasRole('ADMIN')")
    @PutMapping("/users/{userId}/suspend")
    public ResponseEntity<?> suspendUser(@PathVariable Long userId,
                                         @RequestParam(required = false) String reason) {
        try {
            User user = adminService.suspendUser(userId, reason);
            int cancelled = appointmentService.cancelUpcomingAppointmentsForSuspendedUser(user, reason);

            Map<String, Object> response = new LinkedHashMap<>();
            response.put("message", "Account suspended."
                    + (cancelled > 0 ? " " + cancelled + " upcoming appointment(s) were cancelled and the other side was notified." : ""));
            response.put("cancelledAppointments", cancelled);
            response.put("user", toSafeUserMap(user));
            return ResponseEntity.ok(response);
        } catch (RuntimeException e) {
            Map<String, Object> errorResponse = new LinkedHashMap<>();
            errorResponse.put("error", e.getMessage());
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(errorResponse);
        }
    }

    @PreAuthorize("hasRole('ADMIN')")
    @PutMapping("/users/{userId}/reinstate")
    public ResponseEntity<?> reinstateUser(@PathVariable Long userId) {
        try {
            User user = adminService.reinstateUser(userId);
            Map<String, Object> response = new LinkedHashMap<>();
            response.put("message", "Account re-activated. The user can log in again.");
            response.put("user", toSafeUserMap(user));
            return ResponseEntity.ok(response);
        } catch (RuntimeException e) {
            Map<String, Object> errorResponse = new LinkedHashMap<>();
            errorResponse.put("error", e.getMessage());
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(errorResponse);
        }
    }

    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/users")
    public ResponseEntity<List<Map<String, Object>>> getAllUsers(
            @RequestParam(required = false) String role) {
        List<User> users = adminService.getAllUsers();
        if (role != null && !role.isBlank()) {
            users = users.stream()
                    .filter(u -> u.getRole() != null && u.getRole().name().equalsIgnoreCase(role))
                    .collect(Collectors.toList());
        }
        Map<Long, String> doctorStatus = adminService.getDoctorStatusByUserId();
        List<Map<String, Object>> safe = users.stream()
                .map(u -> {
                    Map<String, Object> m = toSafeUserMap(u);
                    if (doctorStatus.containsKey(u.getId())) {
                        m.put("doctorStatus", doctorStatus.get(u.getId()));
                    }
                    return m;
                })
                .collect(Collectors.toList());
        return ResponseEntity.ok(safe);
    }
}
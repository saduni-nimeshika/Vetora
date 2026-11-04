package com.vetora.service;

import com.vetora.entity.Doctor;
import com.vetora.entity.User;
import com.vetora.enums.Role;
import com.vetora.repository.DoctorRepository;
import com.vetora.repository.PasswordResetTokenRepository;
import com.vetora.repository.UserRepository;
import com.vetora.repository.VerificationTokenRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class AdminService {

    private static final Logger logger = LoggerFactory.getLogger(AdminService.class);
    private final DoctorRepository doctorRepository;
    private final UserRepository userRepository;
    private final EmailService emailService;
    private final VerificationTokenRepository verificationTokenRepository;
    private final PasswordResetTokenRepository passwordResetTokenRepository;

    public AdminService(DoctorRepository doctorRepository,
                        UserRepository userRepository,
                        EmailService emailService,
                        VerificationTokenRepository verificationTokenRepository,
                        PasswordResetTokenRepository passwordResetTokenRepository) {
        this.doctorRepository = doctorRepository;
        this.userRepository = userRepository;
        this.emailService = emailService;
        this.verificationTokenRepository = verificationTokenRepository;
        this.passwordResetTokenRepository = passwordResetTokenRepository;
    }

    @Transactional
    public Doctor approveDoctor(Long doctorId) {
        Doctor doctor = doctorRepository.findById(doctorId)
                .orElseThrow(() -> new RuntimeException("Doctor not found"));
        doctor.setApproved(true);
        // Approving also undoes an earlier rejection
        doctor.setRejected(false);
        doctor.setRejectionReason(null);
        doctor.setRejectedAt(null);
        Doctor savedDoctor = doctorRepository.save(doctor);

        User user = doctor.getUser();

        try {
            emailService.sendApprovalEmail(user.getEmail(), user.getName());
            logger.info("✅ Approval email sent to: {}", user.getEmail());
        } catch (Exception e) {
            logger.error("❌ Failed to send approval email: {}", e.getMessage());
        }

        return savedDoctor;
    }

    // A rejection no longer deletes the account. The registration is kept with the admin's reason,
    // the doctor is e-mailed that reason, and the admin can still approve the doctor later.
    @Transactional
    public Doctor rejectDoctor(Long doctorId, String reason) {
        String cleanReason = cleanReason(reason);
        if (cleanReason == null) {
            throw new RuntimeException("Please give a reason so the doctor knows why the registration was not approved.");
        }

        Doctor doctor = doctorRepository.findById(doctorId)
                .orElseThrow(() -> new RuntimeException("Doctor not found"));
        if (Boolean.TRUE.equals(doctor.isApproved())) {
            throw new RuntimeException("This doctor is already approved. Suspend the account instead of rejecting it.");
        }

        doctor.setApproved(false);
        doctor.setRejected(true);
        doctor.setRejectionReason(cleanReason);
        doctor.setRejectedAt(LocalDateTime.now());
        Doctor saved = doctorRepository.save(doctor);

        User user = doctor.getUser();
        try {
            emailService.sendRejectionEmail(user.getEmail(), user.getName(), cleanReason);
            logger.info("✅ Rejection email sent to: {}", user.getEmail());
        } catch (Exception e) {
            logger.error("❌ Failed to send rejection email: {}", e.getMessage());
        }

        return saved;
    }

    // Suspend an account (enabled = false). The user can no longer log in and any token they
    // already hold stops working. Administrator accounts cannot be suspended.
    @Transactional
    public User suspendUser(Long userId, String reason) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("User not found"));
        if (user.getRole() == Role.ADMIN) {
            throw new RuntimeException("Administrator accounts cannot be suspended.");
        }
        if (!user.isEnabled()) {
            throw new RuntimeException("This account is already suspended.");
        }
        String cleanReason = cleanReason(reason);
        if (cleanReason == null) {
            throw new RuntimeException("Please give a reason for the suspension.");
        }

        user.setEnabled(false);
        user.setSuspensionReason(cleanReason);
        user.setSuspendedAt(LocalDateTime.now());
        User saved = userRepository.save(user);

        try {
            emailService.sendSuspensionEmail(user.getEmail(), user.getName(), cleanReason);
        } catch (Exception e) {
            logger.error("❌ Failed to send suspension email: {}", e.getMessage());
        }
        return saved;
    }

    @Transactional
    public User reinstateUser(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("User not found"));
        if (user.isEnabled()) {
            throw new RuntimeException("This account is not suspended.");
        }

        user.setEnabled(true);
        user.setSuspensionReason(null);
        user.setSuspendedAt(null);
        User saved = userRepository.save(user);

        try {
            emailService.sendReinstatedEmail(user.getEmail(), user.getName());
        } catch (Exception e) {
            logger.error("❌ Failed to send reinstatement email: {}", e.getMessage());
        }
        return saved;
    }

    // Trim a free-text reason to the column size (null when empty)
    private String cleanReason(String reason) {
        if (reason == null) return null;
        String r = reason.trim();
        if (r.isEmpty()) return null;
        return r.length() > 250 ? r.substring(0, 250) : r;
    }

    public Doctor getDoctorById(Long doctorId) {
        return doctorRepository.findById(doctorId)
                .orElseThrow(() -> new RuntimeException("Doctor not found"));
    }

    // Waiting for a decision (rejected registrations are listed separately)
    public List<Doctor> getPendingDoctors() {
        return doctorRepository.findByApprovedFalse().stream()
                .filter(d -> !d.isRejectedFlag())
                .collect(Collectors.toList());
    }

    public List<Doctor> getRejectedDoctors() {
        return doctorRepository.findByApprovedFalse().stream()
                .filter(Doctor::isRejectedFlag)
                .collect(Collectors.toList());
    }

    // user id -> PENDING / APPROVED / REJECTED, for the Users page
    public Map<Long, String> getDoctorStatusByUserId() {
        Map<Long, String> status = new HashMap<>();
        for (Doctor d : doctorRepository.findAll()) {
            if (d.getUser() == null) continue;
            String st = Boolean.TRUE.equals(d.isApproved()) ? "APPROVED" : d.isRejectedFlag() ? "REJECTED" : "PENDING";
            status.put(d.getUser().getId(), st);
        }
        return status;
    }

    public List<User> getAllUsers() {
        return userRepository.findAll();
    }

    public String getAdminEmail() {
        try {
            List<User> admins = userRepository.findByRole(Role.ADMIN);
            if (admins != null && !admins.isEmpty() && admins.get(0).getEmail() != null) {
                return admins.get(0).getEmail();
            }
        } catch (Exception e) {
            logger.warn("⚠️ Could not fetch admin email from DB: {}", e.getMessage());
        }
        return "admin@vetora.com";
    }

    public List<String> getAllAdminEmails() {
        try {
            return userRepository.findByRole(Role.ADMIN)
                    .stream()
                    .map(User::getEmail)
                    .collect(Collectors.toList());
        } catch (Exception e) {
            logger.warn("⚠️ Could not fetch admin emails: {}", e.getMessage());
            return Collections.singletonList("admin@vetora.com");
        }
    }
}
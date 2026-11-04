package com.vetora.service;

import com.vetora.dto.AppointmentResponseDTO;
import com.vetora.dto.CompleteVisitRequestDTO;
import com.vetora.entity.*;
import com.vetora.repository.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

/**
 * "Complete visit" in one transaction: medical record + prescriptions (+ optional follow-up
 * reminder) are saved and the appointment is marked COMPLETED. If anything fails, nothing is saved.
 * The status change itself reuses AppointmentService.updateAppointmentStatus so the existing
 * rules and the owner notification/e-mail keep working exactly as before.
 */
@Service
public class AppointmentCompletionService {

    private static final Logger logger = LoggerFactory.getLogger(AppointmentCompletionService.class);

    private final AppointmentRepository appointmentRepository;
    private final UserRepository userRepository;
    private final MedicalRecordRepository medicalRecordRepository;
    private final PrescriptionRepository prescriptionRepository;
    private final ReminderRepository reminderRepository;
    private final AppointmentService appointmentService;

    public AppointmentCompletionService(AppointmentRepository appointmentRepository,
                                        UserRepository userRepository,
                                        MedicalRecordRepository medicalRecordRepository,
                                        PrescriptionRepository prescriptionRepository,
                                        ReminderRepository reminderRepository,
                                        AppointmentService appointmentService) {
        this.appointmentRepository = appointmentRepository;
        this.userRepository = userRepository;
        this.medicalRecordRepository = medicalRecordRepository;
        this.prescriptionRepository = prescriptionRepository;
        this.reminderRepository = reminderRepository;
        this.appointmentService = appointmentService;
    }

    @Transactional
    public AppointmentResponseDTO complete(Long appointmentId, String doctorEmail, CompleteVisitRequestDTO req) {
        User doctor = userRepository.findByEmail(doctorEmail)
                .orElseThrow(() -> new RuntimeException("Doctor not found"));
        Appointment appointment = appointmentRepository.findById(appointmentId)
                .orElseThrow(() -> new RuntimeException("Appointment not found"));

        if (!appointment.getDoctor().getId().equals(doctor.getId())) {
            throw new RuntimeException("You can only update your own appointments!");
        }
        if (appointment.getStatus() != Appointment.AppointmentStatus.APPROVED) {
            throw new RuntimeException("Only approved appointments can be marked as completed.");
        }
        if (LocalDateTime.of(appointment.getAppointmentDate(), appointment.getAppointmentTime())
                .isAfter(LocalDateTime.now())) {
            throw new RuntimeException("You can mark this appointment as completed once its time has started.");
        }
        if (req.getFollowUpDate() != null && !req.getFollowUpDate().isAfter(LocalDate.now())) {
            throw new RuntimeException("Follow-up date must be in the future.");
        }

        Pet pet = appointment.getPet();

        // 1) medical record
        MedicalRecord record = new MedicalRecord();
        record.setPet(pet);
        record.setDoctor(doctor);
        record.setDiagnosis(req.getDiagnosis().trim());
        record.setTreatment(blankToNull(req.getTreatment()));
        record.setNotes(blankToNull(req.getNotes()));
        record.setRecordDate(LocalDateTime.now());
        record.setAppointment(appointment);
        medicalRecordRepository.save(record);

        // 2) prescriptions (optional)
        if (req.getPrescriptions() != null) {
            for (CompleteVisitRequestDTO.PrescriptionItem item : req.getPrescriptions()) {
                Prescription p = new Prescription();
                p.setPet(pet);
                p.setDoctor(doctor);
                p.setMedicationName(item.getMedicationName().trim());
                p.setDosage(item.getDosage().trim());
                p.setFrequency(item.getFrequency().trim());
                p.setDuration(item.getDuration().trim());
                p.setInstructions(blankToNull(item.getInstructions()));
                p.setIsActive(true);
                p.setAppointment(appointment);
                prescriptionRepository.save(p);
            }
        }

        // 3) follow-up reminder (optional)
        if (req.getFollowUpDate() != null) {
            Reminder reminder = new Reminder();
            reminder.setPet(pet);
            reminder.setDoctor(doctor);
            reminder.setType(Reminder.ReminderType.APPOINTMENT);
            reminder.setReminderDateTime(req.getFollowUpDate().atTime(LocalTime.of(9, 0)));
            String msg = blankToNull(req.getFollowUpMessage());
            reminder.setMessage(msg != null ? msg : "Follow-up visit for " + pet.getName() + " — please book an appointment.");
            reminder.setAppointmentId(appointment.getId());
            reminder.setIsSent(false);
            reminder.setIsActive(true);
            reminderRepository.save(reminder);
        }

        // 4) status last: runs the existing validation + owner notification
        AppointmentResponseDTO result = appointmentService.updateAppointmentStatus(appointmentId, doctorEmail, "COMPLETED");
        logger.info("✅ Visit completed for appointment {} (record + {} prescription(s))", appointmentId,
                req.getPrescriptions() == null ? 0 : req.getPrescriptions().size());
        return result;
    }

    private String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}

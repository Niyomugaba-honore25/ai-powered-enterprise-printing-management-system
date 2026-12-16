package com.tomicpress.printaudit.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
public class EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailService.class);

    private final JavaMailSender mailSender;

    @Value("${app.mail.from:no-reply@printaudit.local}")
    private String fromAddress;

    @Value("${app.mail.enabled:false}")
    private boolean mailEnabled;

    public EmailService(JavaMailSender mailSender) {
        this.mailSender = mailSender;
    }

    public boolean isMailEnabled() {
        return mailEnabled;
    }

    public void sendLoginOtp(String toEmail, String fullName, String otpCode) {
        if (!mailEnabled) {
            log.warn("Email delivery disabled (app.mail.enabled=false). OTP for {} was not emailed.", toEmail);
            return;
        }
        if (toEmail == null || toEmail.isBlank()) {
            throw new IllegalStateException("Cannot send OTP: no email address is configured for this account.");
        }

        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(fromAddress);
        message.setTo(toEmail.trim());
        message.setSubject("PrintAudit - Your Login OTP");
        message.setText(buildOtpBody(fullName, otpCode));

        try {
            mailSender.send(message);
            log.info("Login OTP email sent to {}", maskEmail(toEmail));
        } catch (Exception ex) {
            log.error("Failed to send login OTP email to {}: {}", maskEmail(toEmail), ex.getMessage());
            throw new IllegalStateException("Unable to send OTP email. Please verify mail settings or contact the System Administrator.", ex);
        }
    }

    private String buildOtpBody(String fullName, String otpCode) {
        String name = (fullName == null || fullName.isBlank()) ? "User" : fullName.trim();
        return "Hello " + name + ",\n\n"
                + "Your one-time password (OTP) for PrintAudit login is:\n\n"
                + "    " + otpCode + "\n\n"
                + "This code expires in 5 minutes. If you did not attempt to sign in, please contact the System Administrator immediately.\n\n"
                + "Regards,\n"
                + "Enterprise Print Audit System";
    }

    private String maskEmail(String email) {
        if (email == null || !email.contains("@")) return "***";
        String[] parts = email.split("@", 2);
        String local = parts[0];
        String maskedLocal = local.length() <= 2 ? local.charAt(0) + "*" : local.substring(0, 2) + "***";
        return maskedLocal + "@" + parts[1];
    }
}

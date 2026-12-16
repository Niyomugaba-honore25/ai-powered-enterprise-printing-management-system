package com.tomicpress.printaudit.service;

import com.tomicpress.printaudit.entity.Notification;
import com.tomicpress.printaudit.entity.Role;
import com.tomicpress.printaudit.entity.User;
import com.tomicpress.printaudit.repository.NotificationRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class NotificationService {

    private final NotificationRepository notificationRepository;

    public NotificationService(NotificationRepository notificationRepository) {
        this.notificationRepository = notificationRepository;
    }

    @Transactional
    public Notification notifyUser(Long userId, String category, String severity, String title, String message, String linkTab) {
        Notification n = new Notification();
        n.setRecipientUserId(userId);
        n.setCategory(category);
        n.setSeverity(severity);
        n.setTitle(title);
        n.setMessage(message);
        n.setLinkTab(linkTab);
        n.setRead(false);
        return notificationRepository.save(n);
    }

    @Transactional
    public Notification notifyRole(Role role, String category, String severity, String title, String message, String linkTab) {
        Notification n = new Notification();
        n.setTargetRole(role);
        n.setCategory(category);
        n.setSeverity(severity);
        n.setTitle(title);
        n.setMessage(message);
        n.setLinkTab(linkTab);
        n.setRead(false);
        return notificationRepository.save(n);
    }

    public List<Notification> getForUser(User user) {
        return notificationRepository.findForUserOrRole(user.getId(), user.getRole())
                .stream()
                .limit(35)
                .toList();
    }

    @Transactional
    public void markRead(Long id, User user) {
        notificationRepository.findById(id).ifPresent(n -> {
            if ((n.getRecipientUserId() != null && n.getRecipientUserId().equals(user.getId()))
                    || n.getTargetRole() == user.getRole()) {
                n.setRead(true);
                notificationRepository.save(n);
            }
        });
    }

    @Transactional
    public void markAllRead(User user) {
        List<Notification> list = notificationRepository.findForUserOrRole(user.getId(), user.getRole());
        for (Notification n : list) {
            if (!Boolean.TRUE.equals(n.getRead())) {
                n.setRead(true);
                notificationRepository.save(n);
            }
        }
    }
}

package com.tomicpress.printaudit.controller;

import com.tomicpress.printaudit.config.CustomUserDetails;
import com.tomicpress.printaudit.entity.Notification;
import com.tomicpress.printaudit.entity.User;
import com.tomicpress.printaudit.service.NotificationService;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final NotificationService notificationService;

    public NotificationController(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @GetMapping
    public Map<String, Object> list(Authentication auth) {
        User user = ((CustomUserDetails) auth.getPrincipal()).getUser();
        List<Notification> items = notificationService.getForUser(user);
        long unreadCount = items.stream().filter(n -> !Boolean.TRUE.equals(n.getRead())).count();
        return Map.of("items", items, "unreadCount", unreadCount);
    }

    @PostMapping("/{id}/read")
    public Map<String, String> markRead(@PathVariable Long id, Authentication auth) {
        User user = ((CustomUserDetails) auth.getPrincipal()).getUser();
        notificationService.markRead(id, user);
        return Map.of("message", "Marked as read");
    }

    @PostMapping("/read-all")
    public Map<String, String> markAllRead(Authentication auth) {
        User user = ((CustomUserDetails) auth.getPrincipal()).getUser();
        notificationService.markAllRead(user);
        return Map.of("message", "All marked as read");
    }
}

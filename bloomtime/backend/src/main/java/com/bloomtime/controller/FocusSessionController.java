package com.bloomtime.controller;

import com.bloomtime.dto.CreateSessionRequest;
import com.bloomtime.dto.FocusSessionResponse;
import com.bloomtime.service.FocusSessionService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/sessions")
public class FocusSessionController {

    private final FocusSessionService sessionService;

    public FocusSessionController(FocusSessionService sessionService) {
        this.sessionService = sessionService;
    }

    @PostMapping
    public ResponseEntity<FocusSessionResponse> create(
            @AuthenticationPrincipal Long userId,
            @Valid @RequestBody CreateSessionRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(sessionService.createForUser(userId, request));
    }

    @GetMapping
    public List<FocusSessionResponse> getAll(@AuthenticationPrincipal Long userId) {
        return sessionService.findAllForUser(userId);
    }

    @GetMapping("/{id}")
    public FocusSessionResponse getById(
            @AuthenticationPrincipal Long userId,
            @PathVariable Long id
    ) {
        return sessionService.findByIdForUser(id, userId);
    }

    @PatchMapping("/{id}/pause")
    public FocusSessionResponse pause(
            @AuthenticationPrincipal Long userId,
            @PathVariable Long id
    ) {
        return sessionService.pause(id, userId);
    }

    @PatchMapping("/{id}/resume")
    public FocusSessionResponse resume(
            @AuthenticationPrincipal Long userId,
            @PathVariable Long id
    ) {
        return sessionService.resume(id, userId);
    }

    @PatchMapping("/{id}/reset")
    public FocusSessionResponse reset(
            @AuthenticationPrincipal Long userId,
            @PathVariable Long id
    ) {
        return sessionService.reset(id, userId);
    }

    @PatchMapping("/{id}/complete")
    public FocusSessionResponse complete(
            @AuthenticationPrincipal Long userId,
            @PathVariable Long id
    ) {
        return sessionService.complete(id, userId);
    }

    @PatchMapping("/{id}/cancel")
    public FocusSessionResponse cancel(@AuthenticationPrincipal Long userId, @PathVariable Long id) {
        return sessionService.cancel(id, userId);
    }
}

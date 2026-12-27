package com.bloomtime.controller;

import com.bloomtime.entity.User;
import com.bloomtime.service.AdminService;
import com.bloomtime.service.AdminService.GardenStatus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

@RestController
@Validated
@RequestMapping("/api/admin")
public class AdminController {
    private final AdminService admin;

    public AdminController(AdminService admin) {
        this.admin = admin;
    }

    @GetMapping("/overview")
    public AdminService.Overview overview(@AuthenticationPrincipal Long actor) {
        return admin.overview(actor);
    }

    @GetMapping("/users")
    public AdminService.Page<AdminService.Account> users(@AuthenticationPrincipal Long actor,
            @RequestParam(defaultValue = "") @Size(max = 160) String search,
            @RequestParam(defaultValue = "0") @Min(0) @Max(1000000) int page) {
        return admin.accounts(actor, search, page);
    }

    @GetMapping("/gardens")
    public AdminService.Page<AdminService.Garden> gardens(@AuthenticationPrincipal Long actor,
            @RequestParam(defaultValue = "") @Size(max = 160) String search,
            @RequestParam(defaultValue = "0") @Min(0) @Max(1000000) int page) {
        return admin.gardens(actor, search, page);
    }

    @PatchMapping("/users/{id}")
    @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
    public void changeUser(@AuthenticationPrincipal Long actor, @PathVariable @Positive long id,
                           @Valid @RequestBody AccountChange change) {
        admin.changeAccount(actor, id, change.status());
    }

    @PatchMapping("/gardens/{id}")
    @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
    public void changeGarden(@AuthenticationPrincipal Long actor, @PathVariable @Positive long id,
                             @Valid @RequestBody GardenChange change) {
        admin.changeGarden(actor, id, change.status());
    }

    public record AccountChange(@NotNull User.Status status) {}
    public record GardenChange(@NotNull GardenStatus status) {}
}
